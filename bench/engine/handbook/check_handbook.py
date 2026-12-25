"""Checks every piece of JSON in handbook.md: 1.1 schema, names, types and sources of required fields. Usage: python3 check_handbook.py"""
import copy, json, os, re, sys
import jsonschema
HERE = os.path.dirname(os.path.abspath(__file__)); NORM = os.path.join(HERE, "..", "norm11")
sys.dont_write_bytecode = True; sys.path.insert(0, NORM)
from check import P, expressions
SCHEMA = json.load(open(os.path.join(NORM, "norm.schema.json")))
V = jsonschema.Draft202012Validator(SCHEMA)
sub = lambda d: jsonschema.Draft202012Validator({"$ref": "#/$defs/" + d, "$defs": SCHEMA["$defs"]})
faults = []
def bad(where, msg): faults.append("%s: %s" % (where, msg))

NUM = ("whole", "decimal"); ORD = NUM + ("day", "time", "month", "duration")
Lit = lambda v: ("text", None, v)
def norm_type(d):
    t = d["type"]
    if t in ("int", "money"): return ("whole",)
    if t == "ref": return ("ref", d["to"])
    if t in ("choice", "choices"): return (t, tuple(d["options"]))
    if t == "list": return ("values", norm_type(d["of"])) if "of" in d else ("list", d.get("items"), d.get("items_type"))
    return (t,)

class Sheet:
    def __init__(s, sheet, tag):
        s.s, s.tag = sheet, tag; s.types = {}
        for n, r in sheet["records"].items():
            s.types[n] = {k: norm_type(d) for k, d in r["fields"].items()}; s.types[n].update(id=("ref", n), created=("time",))
        for l in sheet.get("lifecycles", []):
            t, f = l["field"].split("."); s.types[t][f] = ("choice", tuple(l["states"]))
        for r in sheet.get("receivables", []):
            s.types[r["name"] + ".charge"] = {"id": ("ref", r["name"] + ".charge"), "created": ("time",), "debtor": ("ref", r["of"]), "amount": ("whole",), "due": ("day",), "paid": ("whole",), "left": ("whole",)}
        s.live = {d["field"] for d in sheet.get("derived", []) if d["worked_out"] == "live"}
        s.codes = {c["field"] for c in sheet.get("codes", [])}
        a = sheet.get("actor"); s.roles = {"admin", "public"}
        if a: s.roles |= set(sheet["records"][a["type"]]["fields"][a["role_field"]]["options"]) if "role_field" in a else {a["role"]}
        s.actor = a and a["type"]
        s.act = {n: s.inputs(n, x) for n, x in sheet.get("actions", {}).items()}
        s.used = 0
    def err(s, m): raise ValueError(m)
    def inputs(s, n, a):
        T, mode = a["target"]["type"], a["target"]["mode"]; out = {}
        for k, d in a.get("input", {}).items():
            if "type" not in d:
                f = s.s["records"][T]["fields"].get(k)
                if f is None: bad(s.tag, "action %s: input %s has no type and %s no such field" % (n, k, T)); continue
                f = {x: y for x, y in f.items() if not (mode in ("change", "upsert") and x in ("required", "default"))}; d = {**f, **d}
            out[k] = d
        for p in re.findall(r"\{(\w+)\}", a["route"]):
            if p not in out:
                if p == "id" and mode == "change": out[p] = {"type": "ref", "to": T}
                else: bad(s.tag, "action %s: path parameter %s is not declared" % (n, p))
        return out
    # --- expressions
    def field(s, t, f):
        if t[0] == "plain":
            if f not in t[1]: s.err("item has no field " + f)
            return norm_type(t[1][f]) if isinstance(t[1][f], dict) else t[1][f]
        if t[0] != "ref": s.err("a dot after a %s" % t[0])
        if f not in s.types[t[1]]: s.err("%s has no field %s" % (t[1], f))
        if t[1] + "." + f in s.codes: s.err("a secret code is read")
        return s.types[t[1]][f]
    def named(s, kind, name): 
        for e in s.s.get(kind, []):
            if e["name"] == name: return e
        s.err("no %s %s" % (kind, name))
    def path(s, p, c):
        w = p.split("."); r = w[0]; rest = w[1:]
        if r in ("now", "today"):
            if c.get("noclock"): s.err(r + " cannot be read here")
            return ("time",) if r == "now" else ("day",)
        if r == "actor":
            if c.get("noactor"): s.err("actor cannot be read here")
            if rest == ["role"]: return ("choice", tuple(s.roles))
            t = ("ref", s.actor); rest = rest[1:]
        elif r in ("calc", "rate", "tally"):
            if r not in c["N"]: s.err(r + " cannot be read here")
            s.used += 1
            if r == "calc": s.calc(s.named("calcs", rest[0]), c); return ("whole",)
            if r == "rate": return s.rate(rest[0], c)
            t = s.tally(s.named("tallies", rest[0]), c); rest = rest[1:]
        elif r == "code_matches": return ("bool",)
        elif r not in c: s.err("%s cannot be read here" % r)
        elif r == "input":
            if rest[0] not in c["input"]: s.err("no input " + rest[0])
            t = norm_type(c["input"][rest[0]]); rest = rest[1:]
        else: t = c[r]
        refs = 0
        for f in rest: refs += t[0] == "ref"; t = s.field(t, f)
        if refs > (3 if r == "actor" else 4): s.err("too many references")
        return t
    def tally(s, t, c):
        c2 = {k: v for k, v in c.items() if k not in ("item", "row", "outer")}
        if "row" in c: c2["outer"] = c["row"]
        c2.update(row=("ref", t["over"]), N=set())
        if "where" in t: s.want(t["where"], c2, "bool")
        if t["fn"] in ("first", "last"): return ("ref", t["over"])
        if t["fn"].startswith("count"): return ("whole",)
        return s.types[t["over"]][t["field"]]
    def rate(s, n, c):
        r = s.s["rates"].get(n) or s.err("no rate " + n)
        for i, k in enumerate(r["keys"]):
            t = s.ty(k["read"], c)
            if isinstance(r["rows"], list):
                for row in r["rows"]:
                    v = row["keys"][i]
                    if t[0] == "choice" and v not in t[1]: s.err("rate %s: %s is not an option" % (n, v))
                    if (k.get("match") == "band") != isinstance(v, dict): s.err("rate %s: band and exact mixed" % n)
            else:
                f = r["rows"]["keys"][i]; f = f if isinstance(f, str) else f["from"]
                if s.types[r["rows"]["type"]][f] != t: s.err("rate %s: key type" % n)
                if not s.s["records"][r["rows"]["type"]]["fields"][f].get("required"): s.err("rate key not required")
        return ("whole",) if r["gives"] in ("int", "money") else (r["gives"],)
    def calc(s, k, c):
        if "round" not in k["steps"][-1] or "when" in k["steps"][-1]: s.err("calc without a last round")
        for st in k["steps"]:
            if "when" in st: s.want(st["when"], c, "bool")
            for x in ("start", "add", "percent", "at_least", "at_most"):
                if x in st: s.want(st[x], c, NUM)
            if "time" in st:
                t = st["time"]; s.want(t["rate"], c, NUM); "length" in t and s.want(t["length"], c, "whole"); a, b = (("day",), ("day",)) if "length" in t else (s.ty(t["from"], c), s.ty(t["to"], c))
                if a != b or a[0] not in ("day", "time"): s.err("time step")
            if "lines" in st:
                l = s.ty(st["lines"]["items"], c)
                item = ("plain", {"value": l[1], "position": ("whole",)}) if l[0] == "values" else ("plain", l[1]) if l[0] == "list" and l[1] else ("ref", l[2] if l[0] == "list" else l[1])
                for e in [st["lines"]["quantity"]] + st["lines"]["unit_price"]: s.want(e, {**c, "item": item}, NUM)
    def want(s, src, c, kinds):
        t = s.ty(src, c)
        if t[0] != "null" and t[0] not in ((kinds,) if isinstance(kinds, str) else kinds): s.err("%r gives %s, not %s" % (src, t[0], kinds))
        return t
    def fits(s, src, c, to):
        t = s.ty(src, c)
        ok = t[0] == "null" or t[:2] == to[:2] or (t[0] == "whole" and to[0] == "decimal") or (t[0] == "text" and len(t) == 3 and to[0] == "choice" and t[2] in to[1]) or (t[0] == to[0] == "choice" and set(t[1]) <= set(to[1])) or (t[0] == to[0] == "text")
        if not ok: s.err("%r gives %s, which does not fit %s" % (src, t, to))
    def ty(s, src, c):
        p = P(src, True); toks = p.t; pos = [0]
        def at(*v): return pos[0] < len(toks) and toks[pos[0]][1] in v and toks[pos[0]][0] in ("op", "path")
        def eat(*v):
            if at(*v): pos[0] += 1; return toks[pos[0] - 1][1]
        def b(t):
            if t[0] not in ("bool", "null"): s.err("a condition is a " + t[0])
        def same(x, y, op):
            for a, d in ((x, y), (y, x)):
                if a[0] == "null": return
                if a[0] == "text" and len(a) == 3 and d[0] == "choice":
                    if a[2] not in d[1]: s.err("%r is not one of %s" % (a[2], d[1]))
                    return
                if a[0] == "text" and len(a) == 3 and d[0] == "ref" and a[2] == "admin": return
            if x[0] in NUM and y[0] in NUM: return
            if x[0] != y[0] or (x[0] == "ref" and x != y): s.err("%s %s %s" % (x[:2], op, y[:2]))
            if op not in ("=", "!=", "in") and x[0] not in ORD + ("choice",): s.err("%s on %s" % (op, x[0]))
        def merge(ts):
            ts = [t for t in ts if t[0] != "null"] or [("null",)]
            ch = [t for t in ts if t[0] == "choice"]
            if ch:
                for t in ts: same(t, ch[0], "=")
                return ch[0]
            for t in ts: same(ts[0], t, "=")
            if len(ts) > 1 and ts[0][0] == "text": return ("text",)
            return ("decimal",) if any(t[0] == "decimal" for t in ts) else ts[0]
        def orr():
            t = andd()
            while eat("or"): b(t); t = andd(); b(t); t = ("bool",)
            return t
        def andd():
            t = nott()
            while eat("and"): b(t); t = nott(); b(t); t = ("bool",)
            return t
        def nott():
            if eat("not"): b(nott()); return ("bool",)
            x = summ(); op = eat("=", "!=", "<", "<=", ">", ">=", "is", "in")
            if not op: return x
            if op == "is": eat("not"); eat("null")
            elif op == "in":
                eat("(")
                while True:
                    same(x, lit(), "in")
                    if not eat(","): break
                eat(")")
            else: same(x, summ(), op)
            return ("bool",)
        def summ():
            x = prod()
            while True:
                op = eat("+", "-")
                if not op: return x
                y = prod()
                if y[0] == "duration" and x[0] in ("day", "time"): continue
                if x[0] in NUM and y[0] in NUM: x = merge([x, y])
                else: s.err("%s %s %s" % (x[0], op, y[0]))
        def prod():
            x = atom()
            while True:
                op = eat("*", "/")
                if not op: return x
                y = atom()
                if x[0] not in NUM or y[0] not in NUM: s.err("* on " + x[0])
                x = ("decimal",) if op == "/" else merge([x, y])
        def lit():
            k, v = toks[pos[0]]; pos[0] += 1
            return {"dur": ("duration",), "num": ("decimal",) if "." in v else ("whole",), "text": Lit(v[1:-1])}.get(k) or (("null",) if v == "null" else ("bool",))
        def atom():
            if eat("("): t = orr(); eat(")"); return t
            k, v = toks[pos[0]]
            if k != "path" or v in ("null", "true", "false"): return lit()
            pos[0] += 1
            if not eat("("): return s.path(v, c)
            args = []
            if v in ("next_open", "open_days"): cal = toks[pos[0]][1]; pos[0] += 1; eat(","); cal in s.s["calendars"] or s.err("no calendar " + cal)
            while not at(")"): args.append(orr()); eat(",")
            eat(")")
            if v.startswith("balance."): 
                if args != [("ref", s.named("balances", v[8:])["of"])]: s.err("balance of another type")
                return ("whole",)
            if v.startswith("account."):
                eat("."); n = toks[pos[0]][1]; pos[0] += 1
                if args != [("ref", s.named("receivables", v[8:])["of"])] or n not in ("owed", "total_open", "credit", "open_due_count"): s.err("account")
                return ("whole",)
            if v == "if": b(args[0]); return merge(args[1:])
            if v in ("coalesce", "min", "max"): return merge(args)
            if v == "elapsed":
                if args[0] != args[1] or args[0][0] not in ("day", "time"): s.err("elapsed of %s and %s" % (args[0], args[1]))
                return ("whole",)
            if v == "start_of": return ("day",)
            if v == "weekday": return ("choice", ("mon", "tue", "wed", "thu", "fri", "sat", "sun"))
            if v in ("day", "month", "year"):
                if args[0][0] not in ("day", "time"): s.err(v + " of " + args[0][0])
                return {"day": ("day",), "month": ("month",), "year": ("whole",)}[v]
            if v in ("minutes", "hours", "days", "months"): args[0][0] == "whole" or s.err(v); return ("duration",)
            if v in ("has_any", "has_all", "has"): return ("bool",)
            if v in ("size", "count", "count_distinct", "open_days"): return ("whole",)
            if v == "next_open": return args[0]
            s.err("function " + v)
        t = orr()
        if pos[0] != len(toks): s.err("text after the end of %r" % src)
        return t
    # --- the sheet
    def run(s):
        S, N = s.s, {"calc", "rate", "tally"}
        def go(where, f):
            try: f()
            except (ValueError, KeyError) as e: bad(s.tag + " " + where, repr(e))
        def actx(a, new=True): 
            T = ("ref", S["actions"][a]["target"]["type"]); c = {"input": s.act[a], "rec": T, "N": N}
            return {**c, "new": T} if new else c
        def mctx(tr):
            if "action" in tr: return actx(tr["action"])
            t, f = tr.get("move", tr.get("timed")).split("."); st = s.types[t][f][1]
            for x in tr.get("from", []) + tr.get("to", []): x in st + ("none",) or s.err("no state " + x)
            return {"rec": ("ref", t), "new": ("ref", t), "N": N}
        filt = lambda t: {"row": ("ref", t), "N": {"tally"}}
        def states(t, xs, f=None):
            ls = [l for l in S["lifecycles"] if l["field"].split(".")[0] == t]
            if len(ls) != 1 and not f: s.err("state_field needed")
            for x in xs: x in ls[0]["states"] or s.err("no state " + x)
        def sort(t, xs):
            for x in xs:
                p = x.split()[0]; tt = ("ref", t)
                for f in p.split("."): tt = s.field(tt, f)
                tt[0] in ("list", "choices", "duration") and s.err("cannot sort by " + p)
        def shape(x, t, key=False, item=None):
            if isinstance(x, str):
                for i, f in enumerate(x.split(".")):
                    if f == "key" and key and i == 0: return
                    if t[0] == "ref" and t[1] + "." + f in s.codes: return
                    t = s.field(t, f)
                return t
            if "$list" in x:
                l = shape(x["$list"], t); l[0] == "list" or s.err("$list of no list"); return shape(x["$fields"], ("plain", l[1]) if l[1] else ("ref", l[2]))
            if "$records" in x:
                r = x["$records"]; s.types[r["over"]][r["by"]] == t or s.err("$records by")
                if "where" in r: s.want(r["where"], {**filt(r["over"]), "outer": t}, "bool")
                sort(r["over"], r.get("sort", [])); return shape(x["$fields"], ("ref", r["over"])) if "$fields" in x else None
            if "$when" in x: s.want(x["$when"], {"row": t, "N": {"tally"}}, "bool")
            if "$of" in x: t = shape(x["$of"], t); t[0] == "ref" or s.err("$of of no ref")
            for k, v in (x["$fields"] if "$fields" in x else x).items(): shape(v, t, key)
        s.shape = shape
        def find(t, f, c):
            for k, e in f.items(): s.fits(e, c, s.types[t][k])
            set(f) == {"id"} or any(u["type"] == t and set(u["fields"]) == set(f) and "while" not in u for u in S.get("uniques", [])) or s.err("find is not a key")
        engine = {l["field"] for l in S.get("lifecycles", [])} | {d["field"] for d in S.get("derived", [])} | s.codes
        source = {(tr["action"], d["field"]) for d in S.get("derived", []) if d["worked_out"] != "live" and "when" not in d for tr in d["worked_out"]["on"] if "action" in tr}
        for n, a in S.get("actions", {}).items():
            def f():
                T, mode = a["target"]["type"], a["target"]["mode"]; F = S["records"][T]["fields"]
                set(a.get("roles", [])) <= s.roles or s.err("role")
                if "find" in a["target"]: find(T, a["target"]["find"], {"input": s.act[n], "N": set()})
                for k, e in a.get("set", {}).items():
                    T + "." + k in engine and s.err("not_writable " + k); s.fits(e, actx(n, False), s.types[T][k])
                for k, d in s.act[n].items():
                    if "by" in d: any(u["type"] == d["to"] and u["fields"] == [d["by"]] and "while" not in u for u in S["uniques"]) or s.err("by is not a key")
                    if "as_items" in d: s.act[n]; it = F[d["as_items"]["list"]]["items"][d["as_items"]["field"]]; it["type"] == d["of"]["type"] or s.err("as_items")
                    elif k in F and T + "." + k not in engine and k not in a.get("set", {}) and k not in a["target"].get("find", {}): norm_type(d)[:2] == s.types[T][k][:2] or s.err("copy of %s does not fit" % k)
                if mode == "create":
                    for k, d in F.items():
                        i = s.act[n].get(k, {})
                        if (d.get("required") or d.get("min_items")) and "default" not in d and not (k in a.get("set", {}) or i.get("required") or "default" in i or i.get("type") == "list" or (n, T + "." + k) in source): s.err("missing_field " + k)
                if "answer" in a: shape(a["answer"], ("ref", T), T == s.actor)
                if "clock" in a: s.act[n][a["clock"]["input"]].get("required") or s.err("clock input not required")
            go("action " + n, f)
        for v in S.get("visibility", []):
            for r in v.get("rows", []): go("visibility " + v["type"], lambda: (set(r["roles"]) <= s.roles or s.err("role"), "where" in r and s.want(r["where"], filt(v["type"]), "bool")))
            for h in v.get("hide", []): go("hide " + v["type"], lambda: ([s.types[v["type"]][x] for x in h["fields"]], "when" in h and s.want(h["when"], filt(v["type"]), "bool")))
        len({v["type"] for v in S.get("visibility", [])}) == len(S.get("visibility", [])) or bad(s.tag, "two visibility entries for one type")
        for l in S.get("lifecycles", []):
            t = l["field"].split(".")[0]
            l["field"].split(".")[1] in S["records"][t]["fields"] and bad(s.tag, "state field also in fields")
            for m in l.get("moves", []):
                def f():
                    a = S["actions"][m["action"]]; a["target"]["type"] == t and a["target"]["mode"] != "create" or s.err("move of " + m["action"])
                    set(m["from"] + [m["to"]]) <= set(l["states"]) or s.err("state")
                    for k in ("as_is", "when"): k in m and s.want(m[k], actx(m["action"], False), "bool")
                go("move " + m["action"], f)
            for m in l.get("timed", []): go("timed " + t, lambda: (s.want(m["at"], {"row": ("ref", t), "N": set(), "noclock": 1, "noactor": 1}, "time"), set(m["from"] + [m["to"]]) <= set(l["states"]) or s.err("state")))
        for g in S.get("guards", []):
            for a in g["actions"]: go("guard", lambda: s.want(g["require"], actx(a), "bool"))
        for w in S.get("windows", []):
            for a in w["actions"]:
                def f():
                    v = s.want(w["value"], actx(a, False), ("day", "time"))
                    for k in ("from", "to", "whole_until"): k in w and (s.want(w[k], actx(a, False), ("day", "time")) != v and v[0] == "day" and s.err("window"))
                    "calendar" in w and w["calendar"] not in S["calendars"] and s.err("calendar"); "step" in w and v[0] != "time" and s.err("step")
                go("window", f)
        for k, c in S.get("calendars", {}).items():
            e = c.get("exceptions")
            if e: go("calendar", lambda: [s.types[e["type"]][e[x]][0] == y or s.err("exception " + x) for x, y in (("day", "day"), ("open", "time"), ("close", "time"))])
        own = lambda t: {"row": ("ref", t), "N": set(), "noclock": 1, "noactor": 1}
        for u in S.get("uniques", []): go("unique", lambda: ([s.types[u["type"]][x] for x in u["fields"]], "while" in u and s.want(u["while"], own(u["type"]), "bool")))
        for t in S.get("tallies", []):
            for a in t.get("limit", {}).get("actions", []): go("limit " + t["name"], lambda: (s.want(s_expr(t), actx(a), NUM), s.tally(t, actx(a))))
        for i in S.get("intervals", []):
            def f():
                r = s.types[i["type"]][i["resource"]]; r[0] == "ref" or s.err("resource"); s.types[i["type"]][i["from"]] == s.types[i["type"]][i["to"]] or s.err("from, to")
                "amount" in i and s.want(i["amount"], own(i["type"]), "whole"); "capacity" in i and s.want(i["capacity"], own(r[1]), "whole"); states(i["type"], i.get("counts_in", []))
            go("interval", f)
        for i in S.get("assigns", []): go("assign", lambda: (s.types[i["type"]][i["into"]] == ("ref", i["pool"]["type"]) or s.err("into"), states(i["type"], i["keep"]["states"]), sort(i["pool"]["type"], i.get("order", [])), [actx(a) for a in i["actions"]]))
        for k in S.get("stocks", []):
            I = k["level"].split(".")[0]
            for c in k.get("claims", []):
                def f():
                    states(c["type"], c["states"]); cx = {"rec": ("ref", c["type"]), "N": set(), "noclock": 1, "noactor": 1}; l = s.ty(c["items"], cx)
                    l[0] == "list" and [d for d in l[1].values() if d.get("to") == I] or l == ("ref", I) or s.err("claims no item"); s.want(c["quantity"], {**cx, "item": ("plain", l[1])}, "whole")
                go("claims", f)
            for a in k.get("add", []): go("add", lambda: (s.fits(a["item"], actx(a["action"]), ("ref", I)), s.want(a["quantity"], actx(a["action"]), "whole")))
        for b in S.get("balances", []):
            for e in b["entries"]: go("balance " + b["name"], lambda: (s.fits(e["holder"], mctx(e["on"]), ("ref", b["of"])), s.want(e["amount"], mctx(e["on"]), "whole")))
        for r in S.get("receivables", []):
            p = r["payments"]; go("receivable", lambda: (s.fits(p["debtor"], actx(p["on"]), ("ref", r["of"])), s.want(p["amount"], actx(p["on"]), "whole"), s.want(p["date"], actx(p["on"]), "day")))
        done = {re.sub("calc.", "", d["value"]) for d in S.get("derived", []) if d["value"].startswith("calc.")}
        for d in S.get("derived", []):
            t, f = d["field"].split("."); 
            if d["worked_out"] == "live": go("live " + f, lambda: s.fits(d["value"], {"row": ("ref", t), "N": N}, s.types[t][f]))
            else:
                for tr in d["worked_out"]["on"]: go("derived " + f, lambda: s.fits(d["value"], mctx(tr), s.types[t][f]))
        for q in S.get("series", []):
            def f():
                c = actx(q["on"]); s.want(q["first"], c, "day"); "count" in q and s.want(q["count"], c, "whole"); k = q["creates"]; c2 = {**c, "period": ("day",)}
                if "type" in k: [s.fits(e, c2, s.types[k["type"]][x]) for x, e in k["fields"].items()]; [x in k["fields"] or not d.get("required") or s.err("missing_field " + x) for x, d in S["records"][k["type"]]["fields"].items()]
                else: s.fits(k["debtor"], c2, ("ref", s.named("receivables", k["charge"])["of"]))
                if "amount" in q: s.calc(s.named("calcs", q["amount"].get("split") or q["amount"]["same"]), c); done.add(q["amount"].get("split"))
            go("series", f)
        for o in S.get("follow_ons", []):
            def f():
                c = {**mctx(o["after"])}; t = o["each"]["type"]; c["row"] = ("ref", t); s.want(o["each"]["where"], c, "bool")
                for d in o["do"]: "move" in d and states(t, [d["move"]["to"]])
            go("follow_on", f)
        for k in S.get("codes", []): go("code", lambda: ([S["actions"][a]["target"]["type"] == k["field"].split(".")[0] or s.err("make_on") for a in k["make_on"]], s.act[k["check"]["action"]][k["check"]["input"]]))
        for w in S.get("waitings", []): go("waiting", lambda: s.ty(w["group"], actx(w["for"], False)))
        for r in S.get("repeat_keys", []): go("repeat", lambda: [S["actions"][a] for a in r["actions"]])
        for n, v in S.get("views", {}).items():
            def f():
                ps = v.get("params", {})
                for p in re.findall(r"\{(\w+)\}", v["route"]): p in ps or s.err("path parameter " + p)
                for p in v.get("parts", {"": v.get("part")}).values():
                    if "one" in p: find(p["one"]["type"], p["one"]["find"], {"input": ps, "N": set()}); shape(p["one"]["fields"], ("ref", p["one"]["type"]))
                    else:
                        x = p.get("list") or p["total"]; "where" in x and s.want(x["where"], {**filt(x["over"]), "input": ps}, "bool"); sort(x["over"], x.get("sort", [])); "fields" in x and shape(x["fields"], ("ref", x["over"]))
            go("view " + n, f)
        # a calc or rate that nothing uses is checked as if a Derived field stored it in the action `book`
        for c in S.get("calcs", []):
            if c["name"] not in done: go("calc " + c["name"], lambda: s.calc(c, actx("book")))
        for n in S.get("rates", {}): 
            if n != "prints": go("rate " + n, lambda: s.rate(n, actx("book")))
        routes = [re.sub(r"\{\w+\}", "{}", x["route"]) for k in ("actions", "views") for x in S.get(k, {}).values()]
        len(routes) == len(set(routes)) or bad(s.tag, "two equal routes")
def s_expr(t): return t["limit"].get("max") or t["limit"]["min"]

def merge(a, b):
    for k, v in b.items():
        if k == "visibility" and k in a: a[k] = [x for x in a[k] if x["type"] not in {y["type"] for y in v}] + v
        elif isinstance(v, dict) and isinstance(a.get(k), dict): merge(a[k], v)
        elif isinstance(v, list) and isinstance(a.get(k), list): a[k] = a[k] + v
        else: a[k] = v
    return a

def main():
    text = open(os.path.join(HERE, "handbook.md")).read(); fences = re.findall(r"```json\n(.*?)```", text, re.S)
    base = {}; n = 0
    def look(sheet, tag):
        for e in V.iter_errors(sheet): bad(tag, "/" + "/".join(map(str, e.absolute_path)) + " " + e.message[:200])
        for at, src in expressions(SCHEMA, sheet, {k: v for k, v in SCHEMA.items() if k != "$defs"}):
            p = P(src, True); p.expr()
            if p.i != len(p.t) or p.ops > 12: bad(tag, at + " " + src)
        if not faults: Sheet(sheet, tag).run()
    for i, f in enumerate(fences): merge(base, json.loads(f)); look(copy.deepcopy(base), "block %d" % (i + 1)); n += 1
    rest = re.sub(r"```json\n.*?```", "", text, flags=re.S)
    kinds = {"sheet": 0}; part3 = rest[rest.index("## 3."):rest.index("## 4.")]; both = copy.deepcopy(base); all_ok = 0
    for x in re.findall(r"`(\{.*?\})`(?!\w)", rest):
        if re.fullmatch(r"\{\w*\}", x) and x != "{}": continue  # a path parameter
        d = json.loads(x); n += 1
        if "`" + x + "`" in part3: look(merge(copy.deepcopy(base), copy.deepcopy(d)), "piece " + x[:70]); kinds["sheet"] += 1; continue
        k = next(iter(d), None)
        if k in ("action", "move", "timed"): e = list(sub("Trigger").iter_errors(d)); t = "Trigger"
        elif k and k.startswith("$"): e = list(sub("ShapeValue11").iter_errors(d)); t = "Shape"
        else: e = []; t = "other " + x
        kinds[t] = kinds.get(t, 0) + 1
        if e: bad(x, e[0].message[:200])
        if t == "Shape": 
            try: s = Sheet(copy.deepcopy(base), x); s.run(); s.shape(d, ("ref", "Sale" if "$list" in d else "Room" if "$records" in d else "Session"))
            except ValueError as e: bad(x, e)
    # the table of keys against the schema
    defs = SCHEMA["$defs"]; props = defs["Sheet11"]["properties"]; REF = {"status", "code", "message"}
    def resolve(d):
        while "$ref" in d or "items" in d: d = defs[d["$ref"].split("/")[-1]] if "$ref" in d else d["items"]
        return d
    def keys(words, d, where):
        d = resolve(d); have = d.get("properties"); seen = set(); i = 0
        if have is None: return
        while i < len(words):
            w = words[i]
            if isinstance(w, list): keys(w, have[last], where + "." + last)
            elif w == "REFUSAL": seen |= REF
            else: last = w.rstrip("*"); seen.add(last); (last in d.get("required", [])) == w.endswith("*") or bad("keys " + where, last + " compulsory or not")
            i += 1
        if seen != set(have): bad("keys " + where, "differ: %s" % (seen ^ set(have)))
    for row in re.findall(r"^\| (\w+) \| (`.*) \|$", rest[rest.index("## 4."):rest.index("**Fields**")], re.M):
        stack = [[]]
        for w in re.findall(r"`[^`]+`|REFUSAL|\(|\)", row[1]):
            if w == "(": stack.append([])
            elif w == ")": x = stack.pop(); stack[-1].append(x)
            else: stack[-1].append(w.strip("`"))
        name = {"action": "actions"}.get(row[0], row[0]); d = props[name]
        if name in ("actions", "calendars", "rates", "views"): d = d["additionalProperties"]
        keys(stack[0], d, row[0]); kinds["key rows"] = kinds.get("key rows", 0) + 1
    print("\n".join(faults)); print("pieces of JSON: %d; %s" % (n, kinds)); print("words:", len(text.split()), " faults:", len(faults)); return bool(faults)
if __name__ == "__main__": sys.exit(main())
