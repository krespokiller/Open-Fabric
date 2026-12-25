"""Load rules of norm.md that a script can check, of norm 1 and 1.1, beyond check.py: names by place, types of expressions, sources of required
fields, writers of fields, routes, keys of find/by, duplicates, use of lists in modes, calculation order, shapes, sort keys; for 1.1 also
lists of values, makers, position, $of, $when, $records and lock_clock.
Usage: python3 load_check.py [sheet.json ...]"""
import glob, json, os, re, sys, importlib.util
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("check", os.path.join(HERE, "..", "norm11", "check.py")); C = importlib.util.module_from_spec(spec); spec.loader.exec_module(C)
NUM = ("int", "money", "decimal"); ORDERED = NUM + ("day", "time", "month", "duration")
WD = ("choice", ("mon", "tue", "wed", "thu", "fri", "sat", "sun"))
class Bad(Exception): pass

class Ast(C.P):
    """Same grammar as check.py, but it gives a tree."""
    def expr(s):
        a = s.conj()
        while s.eat("or"): a = ("bool2", a, s.conj())
        return a
    def conj(s):
        a = s.neg()
        while s.eat("and"): a = ("bool2", a, s.neg())
        return a
    def neg(s): return ("not", s.neg()) if s.eat("not") else s.cmp()
    def cmp(s):
        a = s.sum()
        for o in ("=", "!=", "<", "<=", ">", ">="):
            if s.eat(o): return ("cmp", o, a, s.sum())
        if s.eat("is"): s.eat("not"); s.need("null"); return ("isnull", a)
        if s.eat("in"):
            s.need("("); r = [s.lit()]
            while s.eat(","): r.append(s.lit())
            s.need(")"); return ("in", a, r)
        return a
    def sum(s):
        a = s.prod()
        while s.at("+", "-"): o = s.t[s.i][1]; s.i += 1; a = (o, a, s.prod())
        return a
    def prod(s):
        a = s.atom()
        while s.at("*", "/"):
            o = s.t[s.i][1]; s.i += 1
            a = ("/", a, s.lit()) if o == "/" else ("*", a, s.atom())
        return a
    def lit(s): k, v = s.t[s.i]; s.i += 1; return ("lit", k, v)
    def atom(s):
        k, v = s.t[s.i]
        if s.eat("("): a = s.expr(); s.need(")"); return a
        if k != "path" or v in ("true", "false", "null"): return s.lit()
        s.i += 1
        if s.eat("("):
            args = []
            if not s.at(")"):
                args.append(s.expr())
                while s.eat(","): args.append(s.expr())
            s.need(")"); tail = None
            if s.eat("."): tail = s.t[s.i][1]; s.i += 1
            return ("call", v, args, tail)
        return ("path", v)

V11 = [False]
def parse(src):
    p = Ast(src, V11[0]); a = p.expr()
    if p.i != len(p.t): raise Bad("text after the end")
    return a

class Sheet:
    def __init__(s, d):
        s.d, s.faults, s.n = d, [], 0; V11[0] = d["norm"] == "1.1"
        s.types = {t: dict(r["fields"]) for t, r in d["records"].items()}
        s.engine = {t: {f for f, x in r["fields"].items() if "number" in x and x["type"] == "int"} for t, r in d["records"].items()}
        for l in d.get("lifecycles", []):
            t, f = l["field"].split(".")
            if f in s.types[t]: s.bad("lifecycle", "duplicate_name " + f)
            s.types[t][f] = {"type": "choice", "options": l["states"], "required": True}; s.engine[t].add(f)
        for e in d.get("derived", []) + d.get("codes", []): t, f = e["field"].split("."); s.engine[t].add(f)
        s.live = {e["field"]: e for e in d.get("derived", []) if e["worked_out"] == "live"}
        s.items = {}
        for t, r in d["records"].items():
            for f, x in r["fields"].items():
                if x.get("parent"): s.engine[x["items_type"]].add(x["parent"]); s.items.setdefault(x["items_type"], []).append((t, f))
                if x.get("items_type"): s.engine[x["items_type"]] |= set(x.get("copy", {})) | ({x["position"]} if "position" in x else set())
                if "position" in x:
                    p = (x.get("items") or d["records"][x["items_type"]]["fields"]).get(x["position"])
                    if not p or p["type"] != "int" or set(p) - {"type", "required"}: s.bad(t + "." + f, "position field")
        s.levels = set()
        for k in d.get("stocks", []): t, f = k["level"].split("."); s.levels.add((t, f))
        s.actor = d.get("actor", {}).get("type")
        for r in d.get("receivables", []):
            s.types[r["name"] + ".charge"] = {"debtor": {"type": "ref", "to": r["of"]}, "amount": {"type": "money"}, "due": {"type": "day"}, "month": {"type": "month"},
                "kind": {"type": "choice", "options": r.get("kinds", ["-"])}, "period": {"type": "day"}, "paid": {"type": "money"}, "left": {"type": "money"}, "status": {"type": "choice", "options": ["open", "paid"]},
                "lines": {"type": "list", "items": {"label": {"type": "text"}, "amount": {"type": "money"}}}}
        for k in s.types: s.types[k] = {**s.types[k], "id": {"type": "ref", "to": k}, "created": {"type": "time"}}
        s.tally = {t["name"]: t for t in d.get("tallies", [])}; s.calc = {c["name"]: c for c in d.get("calcs", [])}; s.rate = d.get("rates", {})
        s.bal = {b["name"]: b for b in d.get("balances", [])}; s.acc = {r["name"]: r for r in d.get("receivables", [])}
        s.codes = {c["field"] for c in d.get("codes", [])}
    def bad(s, at, why): s.faults.append("%s: %s" % (at, why))
    # --- types
    def ty(s, f):
        t = f["type"]
        if "of" in f: return ("values", s.ty(f["of"]))
        if t == "ref": return ("ref", f["to"])
        if t in ("choice", "choices"): return (t, tuple(f["options"]))
        if t == "list": return ("list", json.dumps(sorted((f.get("items") or s.d["records"][f["items_type"]]["fields"]).items())))
        return ("int" if t == "money" else t,)
    def item(s, f): return {"value": f["of"], "position": {"type": "int"}} if "of" in f else f["items"] if "items" in f else {**s.types[f["items_type"]]}
    def field(s, T, names):
        """type of a path from a record of T"""
        refs = 0
        for i, n in enumerate(names):
            if n not in s.types[T]: raise Bad("bad_name %s.%s" % (T, n))
            f = s.types[T][n]; key = T + "." + n
            if i == len(names) - 1: return s.ty(f), f
            if f["type"] != "ref": raise Bad("bad_name: %s is not a ref" % n)
            T = f["to"]; refs += 1
            if refs > 3: raise Bad("too_complex")
    def walk(s, env, name):
        p = name.split(".")
        r = p[0]
        if r in ("now", "today"):
            if "no_" + r in env: raise Bad("bad_name " + r)
            return ("time",) if r == "now" else ("day",)
        if r == "actor":
            if "no_actor" in env: raise Bad("bad_name actor")
            if p[1] == "role": return ("choice", tuple(s.roles()))
            if p[1] != "id": raise Bad("bad_name")
            return ("ref", s.actor) if len(p) == 2 else s.field(s.actor, p[2:])[0]
        if r == "turn":
            if "turn" not in env: raise Bad("bad_name turn")
            return ("int",)
        if r == "period":
            if "period" not in env: raise Bad("bad_name period")
            return ("day",)
        if r == "code_matches":
            if r not in env: raise Bad("bad_name code_matches")
            return ("bool",)
        if r in ("calc", "rate", "tally"):
            if r not in env["N"]: raise Bad("bad_name %s not here" % name)
            if r == "calc":
                s.use_calc(p[1], env); return ("int",)
            if r == "rate":
                R = s.rate[p[1]]
                for k in R["keys"]: s.type(k["read"], env)
                return ("int" if R["gives"] == "money" else R["gives"],)
            T = s.tally[p[1]]; s.use_tally(T, env)
            if T["fn"] in ("first", "last"): return s.field(T["over"], p[2:] or ["id"])[0]
            if len(p) > 2: raise Bad("bad_name " + name)
            if T["fn"] in ("count", "count_distinct"): return ("int",)
            return s.field(T["over"], [T["field"]])[0]
        if r == "input":
            if "input" not in env: raise Bad("bad_name input")
            if p[1] not in env["input"]: raise Bad("bad_name input." + p[1])
            f = env["input"][p[1]]
            if len(p) == 2: return s.ty(f)
            if f["type"] != "ref": raise Bad("bad_name " + name)
            return s.field(f["to"], p[2:])[0]
        if r in ("rec", "new", "row", "outer", "item", "each"):
            if r not in env: raise Bad("bad_name %s (not in this place)" % name)
            if isinstance(env[r], dict):
                if p[1] not in env[r]: raise Bad("bad_name " + name)
                f = env[r][p[1]]
                return s.ty(f) if len(p) == 2 else s.field(f["to"], p[2:])[0]
            if len(p) == 1: raise Bad("bad_name " + name)
            t, f = s.field(env[r], p[1:])
            if env.get("own") == r and (len(p) > 2 or env[r] + "." + p[1] in s.live): raise Bad("bad_pair: only own stored fields: " + name)
            if len(p) == 2 and env[r] + "." + p[1] in s.codes: raise Bad("bad_name: secret code read")
            return t
        raise Bad("bad_name " + name)
    def roles(s):
        a = s.d.get("actor", {}); r = [a["role"]] if "role" in a else list(s.d["records"][a["type"]]["fields"][a["role_field"]]["options"]) if a else []
        return r + ["admin", "public"]
    def use_tally(s, T, env):
        e = {k: v for k, v in env.items() if k not in ("row", "item", "outer", "own")}; e["row"] = T["over"]; e["N"] = {"balance", "account"}
        if env.get("filter"): e["outer"] = env["row"]
        e.pop("filter", None)
        if "where" in T: s.cond(T["where"], e, "tally." + T["name"])
    def use_calc(s, name, env, seen=()):
        names = list(s.calc)
        lim = env.get("calc_before", len(names))
        if names.index(name) >= lim: raise Bad("cycle: calc " + name)
        env = {**env, "calc_before": names.index(name)}
        c = s.calc[name]
        for i, st in enumerate(c["steps"]):
            if "when" in st: s.cond(st["when"], env, "calc." + name)
            for k in ("start", "add", "percent", "at_least", "at_most"):
                if k in st: s.want(st[k], env, NUM)
            if "start" in st and i: raise Bad("bad_pair start")
            if "lines" in st:
                L = st["lines"]; p = L["items"].split(".")
                base = env["input"][p[1]] if p[0] == "input" and "input" in env else s.field(env[p[0]], p[1:])[1] if p[0] in env else None
                if base is None: raise Bad("bad_name " + L["items"])
                if p[0] == "input" and len(p) > 2: base = s.field(base["to"], p[2:])[1]
                it = s.item(base) if base["type"] == "list" else base["to"]
                e = {**env, "item": it}
                s.want(L["quantity"], e, NUM)
                for u in L["unit_price"]: s.want(u, e, NUM)
            if "time" in st:
                t = st["time"]
                for k in ("from", "to"): 
                    if k in t: s.want(t[k], env, ("day", "time"))
                s.want(t["rate"], env, NUM)
        if "round" not in c["steps"][-1] or "when" in c["steps"][-1]: raise Bad("bad_pair: last step")
    def want(s, src, env, kinds, at=None):
        t = s.type(src, env)
        if t[0] not in kinds and t[0] != "null": raise Bad("bad_type: %r is %s, wanted %s" % (src, t, kinds))
        return t
    def cond(s, src, env, at=None): return s.want(src, env, ("bool",))
    def type(s, src, env): return s.t(parse(src), env)
    def same(s, a, b):
        if "null" in (a[0], b[0]): return True
        if a[0] in NUM and b[0] in NUM: return True
        for x, y in ((a, b), (b, a)):
            if x[0] == "choice" and y[0] == "lit":
                if y[1] not in x[1]: raise Bad("bad_type: %r is no option of %s" % (y[1], x[1]))
                return True
        ta, tb = ["text" if x[0] == "lit" else x[0] for x in (a, b)]
        return ta == tb and (ta != "ref" or a[1] == b[1])
    def join(s, ts):
        r = ("null",)
        for t in ts:
            if not s.same(r, t): raise Bad("bad_type: %s beside %s" % (r, t))
            if r[0] in ("null", "lit"): r = t if t[0] != "null" else r
            elif t[0] == "decimal": r = t
        return ("text",) if r[0] == "lit" else r
    def t(s, a, env):
        k = a[0]
        if k == "lit":
            if a[1] == "dur": return ("duration",)
            if a[1] == "num": return ("decimal",) if "." in a[2] else ("int",)
            if a[1] == "text": return ("lit", a[2][1:-1].replace("''", "'"))
            return ("null",) if a[2] == "null" else ("bool",)
        if k == "path": return s.walk(env, a[1])
        if k in ("bool2", "not"):
            for x in a[1:]:
                if s.t(x, env)[0] not in ("bool", "null"): raise Bad("bad_type: condition wanted in %s" % (x,))
            return ("bool",)
        if k == "isnull": s.t(a[1], env); return ("bool",)
        if k in ("cmp", "in"):
            l = s.t(a[2] if k == "cmp" else a[1], env)
            rs = [s.t(a[3], env)] if k == "cmp" else [s.t(x, env) for x in a[2]]
            for r in rs:
                if l[0] == "ref" and r[0] == "lit" and "actor.id" in repr(a): continue
                if l[0] in ("choices", "list", "values") or not s.same(l, r): raise Bad("bad_type: compare %s with %s" % (l, r))
                if k == "cmp" and a[1] in ("<", "<=", ">", ">="):
                    if l[0] not in ORDERED + ("choice", "null"): raise Bad("bad_type: order of " + l[0])
                    if l[0] == "choice" and r[0] == "choice" and l[1] != r[1]: raise Bad("bad_type: options differ")
            return ("bool",)
        if k in "+-*/":
            l, r = s.t(a[1], env), s.t(a[2], env)
            if l[0] in ("day", "time") and k in "+-" and r[0] == "duration":
                if l[0] == "day" and a[2][0] == "lit" and re.search("(min|h)$", a[2][2]): raise Bad("bad_type: hours on a day")
                return l
            if l[0] not in NUM or r[0] not in NUM: raise Bad("bad_type: %s %s %s" % (l, k, r))
            return ("decimal",) if k == "/" or "decimal" in (l[0], r[0]) else ("int",)
        if k == "call": return s.call(a, env)
        raise Bad("?")
    def call(s, a, env):
        _, f, args, tail = a
        if f.startswith(("balance.", "account.")):
            g, n = f.split(".")
            if g not in env["N"]: raise Bad("bad_name %s not here" % f)
            x = s.t(args[0], env); of = (s.bal if g == "balance" else s.acc)[n]["of"]
            if x != ("ref", of): raise Bad("bad_type: holder %s" % (x,))
            if g == "account" and tail not in ("owed", "total_open", "credit", "open_due_count"): raise Bad("bad_name " + str(tail))
            return ("int",)
        if f == "prior":
            l = args[0][1].split("."); base = s.field(env[l[0]], l[1:])[1] if l[0] != "input" else env["input"][l[1]]
            it = s.item(base); g = args[1][1].split(".")[1]
            if s.t(args[1], env) != s.ty(it[g]): raise Bad("bad_type prior")
            return s.ty(it[tail])
        t = [s.t(x, env) for x in args]
        if f in ("count", "count_distinct", "has"):
            if t[0][0] != "values" or len(t) != (2 if f == "has" else 1): raise Bad("bad_type: list of values wanted in " + f)
            if f == "has" and not s.same(t[0][1], t[1]): raise Bad("bad_type: has")
            return ("bool",) if f == "has" else ("int",)
        def need(i, ks):
            if t[i][0] not in ks + ("null",): raise Bad("bad_type: argument %d of %s is %s" % (i + 1, f, t[i]))
        n = len(t)
        def cnt(ok):
            if not ok: raise Bad("bad_expression: arguments of " + f)
        if f == "if": cnt(n == 3); need(0, ("bool",)); return s.join(t[1:])
        if f == "coalesce": return s.join(t)
        if f in ("min", "max"): return s.join(t)
        if f in ("has_any", "has_all"):
            cnt(n == 2); need(0, ("choices",)); need(1, ("choices",))
            if t[0] != t[1]: raise Bad("bad_type: options differ")
            return ("bool",)
        if f == "size": need(0, ("choices",)); return ("int",)
        if f in ("day", "month", "year", "weekday"): cnt(n == 1); need(0, ("day", "time")); return {"day": ("day",), "month": ("month",), "year": ("int",), "weekday": WD}[f]
        if f == "start_of":
            cnt(n == 2 and t[0][0] == "lit" and t[0][1] in ("week", "month", "year")); need(1, ("day", "time") + (("int",) if t[0][1] == "year" else ())); return ("day",)
        if f in ("minutes", "hours", "days", "months"): cnt(n == 1); need(0, ("int",)); return ("duration",)
        if f == "elapsed": cnt(n == 4 and t[2][0] == t[3][0] == "lit" and t[0][0] == t[1][0]); need(0, ("day", "time")); return ("int",)
        raise Bad("function " + f)
    def fits(s, t, f):
        w = s.ty(f)
        if t[0] == "null": return True
        if t[0] == "lit": return w[0] == "text" or (w[0] == "choice" and t[1] in w[1])
        if w[0] == "decimal": return t[0] in ("int", "decimal")
        if w[0] in ("choice", "choices"): return t[0] == w[0] and set(t[1]) <= set(w[1])
        return t == w
    def do(s, at, fn):
        s.n += 1
        try: return fn()
        except Bad as e: s.bad(at, str(e))
        except (KeyError, IndexError, TypeError) as e: s.bad(at, "unknown name %r" % (e,))
    def put(s, at, src, env, f):
        def g():
            t = s.type(src, env)
            if not s.fits(t, f): raise Bad("bad_type: %r is %s, field is %s" % (src, t, s.ty(f)))
        s.do(at, g)

    def inputs(s, decl, T, mode):
        out = {}
        for n, x in decl.items():
            y = dict(x)
            if "type" not in y:
                if T is None or n not in s.d["records"][T]["fields"]: raise Bad("bad_name: input %s has no field" % n)
                base = dict(s.d["records"][T]["fields"][n])
                if mode in ("change", "upsert"): base.pop("required", None); base.pop("default", None)
                y = {**base, **y}
            out[n] = y
        return out
    def is_key(s, T, fields): return any(u["type"] == T and "while" not in u and set(u["fields"]) == set(fields) for u in s.d.get("uniques", []))

    def shape(s, T, sh, at, key=False, nest=0):
        if isinstance(sh, str):
            if key and sh == "key": return
            return s.do(at, lambda: s.field(T, sh.split(".")) if not isinstance(T, dict) else s.field(T[sh.split(".")[0]]["to"], sh.split(".")[1:]) if "." in sh else T[sh])
        if "$list" in sh:
            f = s.do(at, lambda: s.field(T, sh["$list"].split(".")))
            if f and f[1]["type"] != "list": s.bad(at, "not a list")
            if f: s.shape(f[1].get("items") or f[1]["items_type"], sh["$fields"], at, nest=nest)
            return
        N = {"tally", "balance", "account"}
        if "$when" in sh:
            e = {"item": T, "N": N, "filter": True} if isinstance(T, dict) else {"row": T, "N": N, "filter": True}
            s.do(at + "/$when", lambda: s.cond(sh["$when"], e))
        if "$of" in sh:
            f = s.do(at, lambda: s.field(T, sh["$of"].split(".")) if not isinstance(T, dict) else (None, T[sh["$of"]]))
            if f and f[1]["type"] != "ref": s.bad(at, "bad_type $of"); return
            if f: s.shape(f[1]["to"], sh["$fields"], at + "/$of", nest=nest)
            return
        if "$when" in sh: return s.shape(T, sh["$fields"], at, nest=nest)
        if "$records" in sh:
            r = sh["$records"]; o = r["over"]
            if isinstance(T, dict): s.bad(at, "bad_type $records in a plain item"); return
            if nest == 2: s.bad(at, "too_complex: $records")
            f = s.do(at, lambda: s.field(o, [r["by"]]))
            if f and (f[0] != ("ref", T) or o + "." + r["by"] in s.live): s.bad(at, "bad_type by")
            if "where" in r: s.do(at, lambda: s.cond(r["where"], {"row": o, "outer": T, "N": N, "filter": True}))
            s.sorts(o, r.get("sort", []), at)
            if "$fields" in sh: s.shape(o, sh["$fields"], at + "/$records", nest=nest + 1)
            return
        for k, v in sh.items(): s.shape(T, v, at + "/" + k, key, nest)
    def sorts(s, T, l, at):
        for k in l:
            t = s.do(at, lambda: s.field(T, k.split()[0].split(".")))
            if t and t[0][0] in ("choices", "duration", "list"): s.bad(at, "bad_type sort " + k)

    def maker(s, at, T, m, e, act):
        """one maker of 9.1; e has the names of its place"""
        f = s.types[T].get(m["list"])
        if not f or f["type"] != "list": s.bad(at, "bad_name list " + m["list"]); return
        if f.get("items_type") == s.actor and s.actor: s.bad(at, "bad_pair actor")
        e = {k: v for k, v in e.items() if k != "row" or not act}
        for k in ("when", "times"):
            if k in m: s.do(at, lambda: s.want(m[k], e, ("bool",) if k == "when" else ("int",)))
        e2 = {**e, "turn": 1}
        if "for_each" in m:
            fe = m["for_each"]; e2["each"] = fe["type"]
            w = {k: v for k, v in e.items() if k != "row" and not (act and k in ("rec", "new"))}
            w.update(row=fe["type"], N={"tally", "balance", "account"})
            if "row" in e: w["outer"] = e["row"]
            if "where" in fe: s.do(at, lambda: s.cond(fe["where"], w))
            s.sorts(fe["type"], fe.get("order", []), at)
        s.fill(at, f, m["fields"], e2)
    def fill(s, at, f, fields, e):
        items = f.get("items") or s.d["records"][f["items_type"]]["fields"]
        engine = set(f.get("copy", {})) | {f.get("position"), f.get("parent")}
        for k, x in fields.items():
            if k in engine: s.bad(at, "not_writable " + k)
            elif k not in items: s.bad(at, "bad_name item field " + k)
            elif x is not None: s.put(at + "." + k, x, e, items[k])
        for k, x in items.items():
            if x.get("required") and "default" not in x and k not in fields and k not in engine: s.bad(at, "missing_field item " + k)
    def run(s):
        d = s.d; ALL = {"calc", "rate", "tally", "balance", "account"}; acts = {}
        writers = {}
        routes = set()
        for n, a in d["actions"].items():
            T, mode = a["target"]["type"], a["target"]["mode"]; at = "actions." + n
            inp = s.do(at, lambda: s.inputs(a.get("input", {}), T, mode)) or {}
            par = re.findall(r"\{(\w+)\}", a["route"])
            if mode == "change" and "id" in par and "id" not in inp: inp["id"] = {"type": "ref", "to": T, "required": True}
            for p in par:
                if p not in inp: s.bad(at, "bad_route: parameter " + p)
            wires = [x.get("wire", k) for k, x in inp.items() if k not in par]
            if len(set(wires)) != len(wires): s.bad(at, "duplicate wire")
            r = re.sub(r"\{\w+\}", "{}", a["route"])
            if r in routes: s.bad(at, "bad_route twice")
            routes.add(r); acts[n] = (T, mode, inp)
            for k, x in inp.items():
                if "as_items" in x:
                    l, f = x["as_items"]["list"], x["as_items"]["field"]; L = s.types[T].get(l, {})
                    if L.get("type") != "list": s.bad(at, "bad_name as_items " + l); continue
                    s.fill(at + ".as_items", L, {f: None}, {})
                    if not s.fits(s.ty(x["of"]), (L.get("items") or s.types[L["items_type"]])[f]): s.bad(at, "bad_type as_items")
                    if "items_type" in L and mode != "create": s.bad(at, "bad_pair as_items typed list in " + mode)
                    if x["repeats"] == "keep" and L.get("unique_by") == f: s.bad(at, "bad_pair repeats keep")
                    if l in inp and l != k or sum(y.get("as_items", {}).get("list") == l for y in inp.values()) > 1: s.bad(at, "bad_pair two inputs for " + l)
                elif "of" in x and k in d["records"][T]["fields"]: s.bad(at, "bad_type: list of values has the name of a field")
                if "of" in x and "by" in x["of"] and not s.is_key(x["of"]["to"], [x["of"]["by"]]): s.bad(at, "bad_key by")
                if x["type"] == "list" and "items_type" in x and mode != "create": s.bad(at, "bad_pair: typed list in " + mode)
                if "by" in x and not s.is_key(x["to"], [x["by"]]): s.bad(at, "bad_key by")
                if x["type"] == "list" and "at_least" in x:
                    L = x["at_least"]; s.do(at, lambda: s.cond(L["where"], {"item": s.item(x), "input": inp, "N": set()}))
                    if "when" in L: s.do(at, lambda: s.cond(L["when"], {"input": inp, "N": set()}))
            find = a["target"].get("find")
            if find:
                if mode == "create": s.bad(at, "bad_pair find")
                if set(find) != {"id"} and not s.is_key(T, find): s.bad(at, "bad_key find")
                for f, e in find.items(): s.put(at + ".find", e, {"input": inp, "N": set()}, s.types[T][f])
            env = {"rec": T, "input": inp, "N": ALL}
            for f, e in a.get("set", {}).items():
                if f not in d["records"][T]["fields"]: s.bad(at, "bad_name set " + f); continue
                if f in s.engine[T] or (T, f) in s.levels or (find and f in find): s.bad(at, "not_writable " + f)
                s.put(at + ".set." + f, e, env, s.types[T][f])
            got = set(a.get("set", {})) | set(find or {})
            for m in a.get("make_items", []):
                if mode != "create": s.bad(at, "bad_pair make_items")
                s.maker(at + ".make_items", T, m, {"input": inp, "N": ALL}, True)
                if "when" not in m: got.add(m["list"])
            got |= {x["as_items"]["list"] for x in inp.values() if "as_items" in x}
            if mode != "change" and T in s.items: s.bad(at, "bad_pair: item type created by an action")
            for k, x in inp.items():
                if k in d["records"][T]["fields"] and k not in got and k not in s.engine[T] and not ((T, k) in s.levels and mode != "create"):
                    t = s.ty({**x, "to": x.get("to")}) if x["type"] != "list" else None
                    if t and not s.fits(t, s.types[T][k]): s.bad(at, "bad_type copy " + k)
                    if x.get("required") or "default" in x or mode == "upsert": got.add(k)
            if mode != "change":
                for f, x in d["records"][T]["fields"].items():
                    need = x.get("required") or x.get("min_items", 0) > 0
                    if need and x["type"] == "list" and f in inp: continue
                    if need and "default" not in x and f not in got and f not in s.engine[T]: s.bad(at, "missing_field " + f)
            for c in ([a["clock"]] if "clock" in a else []):
                if inp[c["input"]]["type"] not in ("time", "day") or not inp[c["input"]].get("required"): s.bad(at, "bad_type clock")
                if c.get("in_order") and mode == "create" or any("timed" in l for l in d.get("lifecycles", []) if l["field"].split(".")[0] == T): s.bad(at, "bad_pair clock")
            if a.get("answer") is not None: s.shape(T, a["answer"], at + ".answer", key=(mode == "create" and T == s.actor))
            for r in a.get("roles", []):
                if r not in s.roles(): s.bad(at, "role " + r)
        def aenv(n, new=True):
            T, mode, inp = acts[n]; e = {"rec": T, "input": inp, "N": ALL}
            if new: e["new"] = T
            return e
        def tenv(tr):
            if "action" in tr: return aenv(tr["action"])
            T = (tr.get("move") or tr["timed"]).split(".")[0]
            st = [l for l in d["lifecycles"] if l["field"] == (tr.get("move") or tr["timed"])][0]["states"]
            for x in tr.get("from", []) + tr.get("to", []):
                if x not in st + ["none"]: s.bad("trigger", "bad_name state " + x)
            return {"rec": T, "new": T, "N": ALL}
        for v in d.get("visibility", []):
            e = {"row": v["type"], "filter": True, "N": {"tally", "balance", "account"}}
            for r in v.get("rows", []) + v.get("hide", []):
                for k in ("where", "when"):
                    if k in r: s.do("visibility." + v["type"], lambda: s.cond(r[k], e))
                for f in r.get("fields", []):
                    if f not in s.types[v["type"]]: s.bad("visibility", "bad_name " + f)
                for x in r.get("roles", []):
                    if x not in s.roles(): s.bad("visibility", "role " + x)
        for l in d.get("lifecycles", []):
            T = l["field"].split(".")[0]
            for m in l.get("moves", []):
                at = l["field"] + "." + m["action"]
                if acts[m["action"]][0] != T: s.bad(at, "bad_name: target type")
                if acts[m["action"]][1] == "create": s.bad(at, "bad_pair create in moves")
                for x in m["from"] + [m["to"]]:
                    if x not in l["states"]: s.bad(at, "bad_name state " + x)
                if "when" in m: s.do(at, lambda: s.cond(m["when"], aenv(m["action"], False)))
                if "as_is" in m: s.do(at, lambda: s.cond(m["as_is"], {**aenv(m["action"], False), "code_matches": 1}))
            for m in l.get("timed", []): s.do(l["field"], lambda: s.want(m["at"], {"row": T, "N": set(), "no_now": 1, "no_today": 1, "no_actor": 1}, ("time",)))
        for i, w in enumerate(d.get("windows", [])):
            for n in w["actions"]:
                e = aenv(n, False); at = "windows/%d" % i
                t = s.do(at, lambda: s.want(w["value"], e, ("day", "time")))
                for k in ("from", "to"):
                    if k in w:
                        x = s.do(at, lambda: s.want(w[k], e, ("day", "time")))
                        if t and x and t[0] == "day" and x[0] == "time": s.bad(at, "bad_type day against time")
                if "whole_until" in w and s.do(at, lambda: s.type(w["whole_until"], e)) != t: s.bad(at, "bad_type whole_until")
                if "calendar" in w and w["calendar"] not in d.get("calendars", {}): s.bad(at, "bad_name calendar")
                if "when" in w: s.do(at, lambda: s.cond(w["when"], e))
        for i, g in enumerate(d.get("guards", [])):
            for n in g["actions"]:
                for k in ("require", "when"):
                    if k in g: s.do("guards/%d" % i, lambda: s.cond(g[k], aenv(n)))
        for u in d.get("uniques", []):
            for f in u["fields"]:
                if f not in s.types[u["type"]] or u["type"] + "." + f in s.live: s.bad("uniques", "bad_name " + f)
            if "while" in u: s.do("uniques", lambda: s.cond(u["while"], {"row": u["type"], "own": "row", "N": set()}))
        for t in d.get("tallies", []):
            if (t["fn"] in ("count", "first", "last")) == ("field" in t): s.bad("tally." + t["name"], "bad_pair field")
            if "field" in t: s.do("tally." + t["name"], lambda: s.field(t["over"], [t["field"]]))
            if "order" in t: s.sorts(t["over"], t["order"], "tally." + t["name"])
            if "limit" in t:
                for n in t["limit"]["actions"]:
                    s.do("limit." + t["name"], lambda: s.use_tally(t, aenv(n)))
                    s.do("limit." + t["name"], lambda: s.want(t["limit"].get("max") or t["limit"]["min"], aenv(n), NUM))
        for v in d.get("intervals", []):
            for f in (v["from"], v["to"], v["resource"]): s.do("interval", lambda: s.field(v["type"], [f]))
        for v in d.get("assigns", []):
            for n in v["actions"]:
                e = {**aenv(n), "row": v["pool"]["type"], "N": {"tally", "balance", "account"}}
                if "where" in v["pool"]: s.do("assign", lambda: s.cond(v["pool"]["where"], e))
            s.sorts(v["pool"]["type"], v.get("order", []), "assign")
        for v in d.get("stocks", []):
            for c in v.get("claims", []):
                f = s.do("claims", lambda: s.field(c["type"], c["items"].split(".")[1:])[1])
                e = {"rec": c["type"], "item": s.item(f) if f["type"] == "list" else f["to"], "N": set(), "no_now": 1, "no_today": 1, "no_actor": 1}
                if "quantity" in c: s.do("claims", lambda: s.want(c["quantity"], e, ("int",)))
                if "item" in c and e["item"][c["item"]]["to"] != v["level"].split(".")[0]: s.bad("claims", "bad_type item")
            for a in v.get("add", []):
                x = s.do("add", lambda: s.type(a["item"], aenv(a["action"])))
                if x != ("ref", v["level"].split(".")[0]): s.bad("add", "bad_type item %s" % (x,))
                s.do("add", lambda: s.want(a["quantity"], aenv(a["action"]), ("int",)))
        for b in d.get("balances", []):
            if "opening" in b: s.do("opening", lambda: s.want(b["opening"], {"row": b["of"], "N": set(), "no_actor": 1}, ("int",)))
            for x in b["entries"]:
                e = tenv(x["on"]); at = "balance.%s %s" % (b["name"], x["on"])
                if s.do(at, lambda: s.type(x["holder"], e)) != ("ref", b["of"]): s.bad(at, "holder type")
                s.do(at, lambda: s.want(x["amount"], e, ("int",)))
        for r in d.get("receivables", []):
            for x in r.get("charges", []):
                e = tenv(x["on"])
                if "when" in x: s.do("charge", lambda: s.cond(x["when"], e))
                if s.do("charge", lambda: s.type(x["debtor"], e)) != ("ref", r["of"]): s.bad("charge", "debtor")
                s.do("charge", lambda: s.want(x["amount"], e, ("int",))); s.do("charge", lambda: s.want(x["due"], e, ("day",)))
            p = r.get("payments")
            if p:
                e = aenv(p["on"])
                if acts[p["on"]][1] != "create": s.bad("payments", "bad_pair")
                if s.do("payments", lambda: s.type(p["debtor"], e)) != ("ref", r["of"]): s.bad("payments", "debtor")
                s.do("payments", lambda: s.want(p["amount"], e, ("int",))); s.do("payments", lambda: s.want(p["date"], e, ("day",)))
                if "counts_while" in p: s.do("payments", lambda: s.cond(p["counts_while"], {"row": acts[p["on"]][0], "own": "row", "N": set(), "no_now": 1, "no_today": 1, "no_actor": 1}))
        def make(at, T, fields, e, into=()):
            if T in s.items: s.bad(at, "bad_pair: item type created")
            for f, x in fields.items():
                if f in s.engine[T]: s.bad(at, "not_writable " + f)
                if f not in d["records"][T]["fields"]: s.bad(at, "bad_name " + f); continue
                s.put(at + "." + f, x, e, s.types[T][f])
            for f, x in d["records"][T]["fields"].items():
                if (x.get("required") or x.get("min_items", 0)) and "default" not in x and f not in fields and f not in s.engine[T] and f not in into: s.bad(at, "missing_field " + f)
            if T == s.actor: s.bad(at, "bad_pair actor")
        for i, r in enumerate(d.get("series", [])):
            at = "series/%d" % i; e = aenv(r["on"])
            if "when" in r: s.do(at, lambda: s.cond(r["when"], e))
            if "for_each" in r: e["row"] = r["for_each"]["type"]; s.do(at, lambda: s.cond(r["for_each"]["where"], e))
            s.do(at, lambda: s.want(r["first"], e, ("day",)))
            s.do(at, lambda: s.want(r["count"], e, ("int",)) if "count" in r else s.want(r["until"], e, ("day",)))
            c = r["creates"]; e2 = {**e, "period": 1}
            if "charge" in c:
                if s.do(at, lambda: s.type(c["debtor"], e2)) != ("ref", s.acc[c["charge"]]["of"]): s.bad(at, "debtor")
                if "amount" not in r: s.bad(at, "amount needed")
            else: make(at, c["type"], c["fields"], e2, [r.get("amount", {}).get("into")])
            if "amount" in r: s.do(at, lambda: s.use_calc(r["amount"].get("split") or r["amount"]["same"], e))
        for r in d.get("derived", []):
            T, f = r["field"].split(".")
            if r["worked_out"] == "live":
                if any(k in s.types[T][f] for k in ("required", "default", "min", "max", "length")): s.bad(r["field"], "bad_pair live with limits")
                s.put("derived." + f, r["value"], {"row": T, "filter": True, "N": ALL}, s.types[T][f])
            else:
                for tr in r["worked_out"]["on"]: s.put("derived." + f, r["value"], tenv(tr), s.types[T][f])
        for i, r in enumerate(d.get("follow_ons", [])):
            at = "follow_ons/%d" % i; e = tenv(r["after"])
            if "when" in r: s.do(at, lambda: s.cond(r["when"], e))
            e2 = dict(e)
            if "each" in r:
                e2["row"] = r["each"]["type"]; s.do(at, lambda: s.cond(r["each"]["where"], {**e2, "N": {"tally", "balance", "account"}, "filter": True}))
            for x in r["do"]:
                if ("move" in x or "set" in x or "add_items" in x) and "each" not in r: s.bad(at, "bad_pair"); continue
                if "add_items" in x: s.maker(at + ".add_items", e2["row"], x["add_items"], e2, False)
                for m in x.get("create", {}).get("make_items", []): s.maker(at + ".make_items", x["create"]["type"], m, e2, False)
                if "set" in x:
                    for f, y in x["set"].items():
                        if f in s.engine[e2["row"]]: s.bad(at, "not_writable " + f)
                        s.put(at, y, e2, s.types[e2["row"]][f])
                if "create" in x: make(at, x["create"]["type"], x["create"]["fields"], e2, [m["list"] for m in x["create"].get("make_items", []) if "when" not in m])
                if "move" in x and not any(l["field"].split(".")[0] == e2["row"] and x["move"]["to"] in l["states"] for l in d["lifecycles"]): s.bad(at, "bad_name state")
        for c in d.get("codes", []):
            T, f = c["field"].split(".")
            if "required" in s.types[T][f] or "default" in s.types[T][f]: s.bad("code", "bad_pair")
            for n in c["make_on"] + [c["check"]["action"]]:
                if acts[n][0] != T: s.bad("code", "bad_name")
            if acts[c["check"]["action"]][2][c["check"]["input"]]["type"] != "text": s.bad("code", "bad_type")
            if c.get("lock_clock") == "call" and "clock" not in d["actions"][c["check"]["action"]]: s.bad("code", "bad_pair lock_clock")
            if "valid_while" in c: s.do("code", lambda: s.cond(c["valid_while"], {"rec": T, "N": set(), "no_actor": 1}))
        for n, v in d["views"].items():
            at = "views." + n; inp = {k: dict(x) for k, x in v.get("params", {}).items()}
            r = re.sub(r"\{\w+\}", "{}", v["route"])
            if r in routes: s.bad(at, "bad_route twice")
            routes.add(r)
            for p in re.findall(r"\{(\w+)\}", v["route"]):
                if p not in inp: s.bad(at, "bad_route " + p)
            for k, p in ({"-": v["part"]} if "part" in v else v["parts"]).items():
                if "one" in p:
                    o = p["one"]
                    if set(o["find"]) != {"id"} and not s.is_key(o["type"], o["find"]): s.bad(at, "bad_key")
                    for f, e in o["find"].items(): s.put(at, e, {"input": inp, "N": set()}, s.types[o["type"]][f])
                    s.shape(o["type"], o["fields"], at + "." + k)
                else:
                    o = p.get("list") or p["total"]
                    if "where" in o: s.do(at, lambda: s.cond(o["where"], {"row": o["over"], "input": inp, "filter": True, "N": {"tally", "balance", "account"}}))
                    if "sort" in o: s.sorts(o["over"], o["sort"], at)
                    if "latest_per" in o: s.sorts(o["over"], o["latest_per"]["order"] + o["latest_per"]["by"], at)
                    if "fields" in o: s.shape(o["over"], o["fields"], at + "." + k)
                    if "total" in p and o["fn"] != "count": s.do(at, lambda: s.field(o["over"], [o["field"]]))
        for n in s.calc:
            if not re.search(r"calc\.%s\b|\"(split|same)\": \"%s\"" % (n, n), json.dumps(d)): s.bad("calc." + n, "unused")
        for n in s.tally:
            if "limit" not in s.tally[n] and not re.search(r"tally\.%s\b" % n, json.dumps(d)): s.bad("tally." + n, "unused")

def main(files):
    bad = C.main(files)
    for f in files:
        s = Sheet(json.load(open(f))); s.run()
        print("%s: %d places checked, %d faults" % (os.path.basename(f), s.n, len(s.faults)))
        for x in s.faults: print("   ", x)
        bad += len(s.faults)
    return bad
if __name__ == "__main__": sys.exit(1 if main(sys.argv[1:] or sorted(glob.glob(os.path.join(HERE, "*.sheet.json")))) else 0)
