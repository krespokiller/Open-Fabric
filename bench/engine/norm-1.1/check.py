"""Checks examples/*.sheet.json against norm.schema.json and every expression in them against the grammar of norm.md 5.1.
A sheet with "norm": 1 is checked as version 1.0, one with "norm": "1.1" as version 1.1.
Usage: python3 check.py [sheet.json ...]"""
import glob, json, os, re, sys
import jsonschema
HERE = os.path.dirname(os.path.abspath(__file__))
TOKEN = re.compile(r"""\s*(?:(?P<dur>\d+(?:min|h|d|w|mo|y)(?![A-Za-z0-9_]))|(?P<num>\d+(?:\.\d+)?(?![A-Za-z0-9_.]))|(?P<text>'(?:[^'\0]|'')*')
 |(?P<path>[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)|(?P<op>!=|<=|>=|[=<>()+\-*/,.]))""", re.X)
WORDS = {"and", "or", "not", "is", "in", "null", "true", "false"}
FUNCS = {"if", "coalesce", "min", "max", "has_any", "has_all", "size", "day", "month", "year", "weekday", "start_of", "minutes", "hours", "days",
         "months", "elapsed", "next_open", "open_days", "prior"}
FUNCS11 = FUNCS | {"count", "count_distinct", "has"}
ROOTS = {"input", "rec", "new", "row", "outer", "item", "period", "actor", "now", "today", "calc", "rate", "tally", "code_matches"}
ROOTS11 = ROOTS | {"turn", "each"}

class P:
    def __init__(s, src, v11=False):
        s.funcs, s.roots = (FUNCS11, ROOTS11) if v11 else (FUNCS, ROOTS)
        s.t, i = [], 0
        src = src.rstrip()
        while i < len(src):
            m = TOKEN.match(src, i)
            if not m: raise ValueError("bad character at %d in %r" % (i, src))
            s.t.append((m.lastgroup, m.group(m.lastgroup))); i = m.end()
        s.i = s.ops = 0; s.names = []
    def at(s, *v): return s.i < len(s.t) and s.t[s.i][1] in v and s.t[s.i][0] in ("op", "path")
    def eat(s, *v):
        if s.at(*v): s.i += 1; return True
        return False
    def need(s, v):
        if not s.eat(v): raise ValueError("expected " + v)
    def expr(s):
        s.conj()
        while s.eat("or"): s.ops += 1; s.conj()
    def conj(s):
        s.neg()
        while s.eat("and"): s.ops += 1; s.neg()
    def neg(s):
        if s.eat("not"): s.ops += 1; s.neg()
        else: s.cmp()
    def cmp(s):
        s.sum()
        if s.eat("=", "!=", "<", "<=", ">", ">="): s.ops += 1; s.sum()
        elif s.eat("is"): s.ops += 1; s.eat("not"); s.need("null")
        elif s.eat("in"):
            s.ops += 1; s.need("("); s.lit()
            while s.eat(","): s.lit()
            s.need(")")
    def sum(s):
        s.prod()
        while s.eat("+", "-"): s.ops += 1; s.prod()
    def prod(s):
        s.atom()
        while s.at("*", "/"):
            s.ops += 1
            if s.eat("/"):
                if s.t[s.i][0] != "num" or float(s.t[s.i][1]) == 0: raise ValueError("division by something else than a number")
                s.i += 1
            else: s.eat("*"); s.atom()
    def lit(s):
        k, v = s.t[s.i]
        if k in ("dur", "num", "text") or v in ("true", "false", "null"): s.i += 1
        else: raise ValueError("literal expected, got " + v)
    def atom(s):
        if s.i >= len(s.t): raise ValueError("unexpected end")
        k, v = s.t[s.i]
        if s.eat("("): s.expr(); s.need(")"); return
        if k != "path" or v in ("true", "false", "null"): s.lit(); return
        if v in WORDS: raise ValueError("unexpected " + v)
        s.i += 1
        if s.eat("("):
            if v not in s.funcs and not v.startswith(("balance.", "account.")): raise ValueError("unknown function " + v)
            if not s.at(")"):
                s.expr()
                while s.eat(","): s.expr()
            s.need(")")
            if s.eat("."): s.i += 1
        elif v.split(".")[0] not in s.roots: raise ValueError("unknown name " + v)
        s.names.append(v)

def expressions(schema, node, sub, at=""):
    """Every string that the schema calls Expr."""
    if "$ref" in sub:
        name = sub["$ref"].split("/")[-1]
        if name == "Expr": yield at, node; return
        sub = schema["$defs"][name]
    if "then" in sub and "else" in sub:
        ok = jsonschema.Draft202012Validator(sub["if"]).is_valid(node)
        yield from expressions(schema, node, sub["then" if ok else "else"], at); return
    for alt in sub.get("oneOf", []) + sub.get("anyOf", []):
        if ("properties" in alt or "$ref" in alt) and not list(jsonschema.Draft202012Validator({**alt, "$defs": schema["$defs"]}).iter_errors(node)):
            yield from expressions(schema, node, alt, at)
    if isinstance(node, dict):
        for k, v in node.items():
            s = sub.get("properties", {}).get(k, sub.get("additionalProperties"))
            if isinstance(s, dict): yield from expressions(schema, v, s, at + "/" + k)
    if isinstance(node, list) and isinstance(sub.get("items"), dict):
        for i, v in enumerate(node): yield from expressions(schema, v, sub["items"], at + "/%d" % i)

def main(files):
    schema = json.load(open(os.path.join(HERE, "norm.schema.json")))
    check = jsonschema.Draft202012Validator(schema)
    bad = 0
    for f in files:
        sheet = json.load(open(f)); n = 0
        for e in check.iter_errors(sheet): bad += 1; print(f, "/" + "/".join(map(str, e.absolute_path)), e.message[:300])
        for at, src in expressions(schema, sheet, {k: v for k, v in schema.items() if k != "$defs"}):
            n += 1
            try:
                p = P(src, sheet["norm"] == "1.1"); p.expr()
                if p.i != len(p.t): raise ValueError("text after the end: %r" % (p.t[p.i][1],))
                if p.ops > 12: raise ValueError("too complex")
            except ValueError as e: bad += 1; print(f, at, repr(src), e)
        calls = f.replace(".sheet.", ".calls.")
        m = len(json.load(open(calls))["calls"]) if os.path.exists(calls) else 0
        print("%s: %d expressions, %d calls" % (os.path.basename(f), n, m))
    print("faults:", bad); return bad
if __name__ == "__main__":
    sys.exit(1 if main(sys.argv[1:] or sorted(glob.glob(os.path.join(HERE, "examples", "*.sheet.json")))) else 0)
