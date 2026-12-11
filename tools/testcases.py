#!/usr/bin/env python3
"""Casos de prueba: catálogo previo, validación, vista previa y publicación a Xray (Cloud + Jira).

  catalog  <ID> [--text palabra ...] [--no-jira]   casos preexistentes (locales + Xray/Jira) para REUTILIZAR
  validate <ID>                                    valida testcases/<ID>/cases.json y cobertura de REQ
  markdown <ID>                                    genera testcases/<ID>/cases.md legible desde cases.json (sin red)
  render   <ID> --format manual|gherkin            vista previa del formato elegido (sin red)
  publish  <ID> --format manual|gherkin [--apply]  sube a Xray SOLO casos aprobados. Sin --apply = simulación

El formato (manual o gherkin) lo decide el QA al publicar: no hay valor por defecto.
Credenciales en .env (ver .env.example): Jira (JIRA_*) y Xray Cloud (XRAY_*).
"""
import argparse, json, os, re, sys, time, urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import history, net  # noqa: E402
from env import ROOT, load_env, need  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

TECHNIQUES = {"EP", "BVA", "ST", "DT", "PAIRWISE", "ERROR_GUESSING", "USE_CASE"}
PRIORITIES = {"High", "Medium", "Low"}
DECISIONS = {"new", "reuse", "update"}
JIRA_KEY = re.compile(r"^[A-Za-z][A-Za-z0-9_]+-\d+$")
KW = {"es": ("Dado", "Cuando", "Entonces", "Y"), "en": ("Given", "When", "Then", "And")}


def out(o): print(json.dumps(o, ensure_ascii=False, indent=2))
def cdir(i): return ROOT / "testcases" / i
def load_cases(i):
    f = cdir(i) / "cases.json"
    if not f.exists(): raise SystemExit(f"No existe {f.relative_to(ROOT)}")
    return json.loads(f.read_text(encoding="utf-8"))
def story_key(i): return i if JIRA_KEY.match(i) and not i.upper().startswith("ADO-") else None
def jql_str(s): return s.replace("\\", "\\\\").replace('"', '\\"')
def label(s): return re.sub(r"[^\w.\-]", "_", s)


# ---------- validación ----------
def validate(i, data):
    errs, ids = [], set()
    if data.get("hu") != i: errs.append(f"'hu' debe ser {i}")
    cases = data.get("cases") or []
    if not cases: errs.append("sin casos")
    for c in cases:
        cid = c.get("id", "?")
        if cid in ids: errs.append(f"{cid}: id duplicado")
        ids.add(cid)
        for k in ("id", "title"):
            if not c.get(k): errs.append(f"{cid}: falta {k}")
        for k in ("req", "when", "then"):
            if not (isinstance(c.get(k), list) and c[k]): errs.append(f"{cid}: '{k}' debe ser lista no vacía")
        if c.get("technique") not in TECHNIQUES: errs.append(f"{cid}: technique ∈ {sorted(TECHNIQUES)}")
        if c.get("priority") not in PRIORITIES: errs.append(f"{cid}: priority ∈ {sorted(PRIORITIES)}")
        r = c.get("reuse") or {}
        if r.get("decision") not in DECISIONS: errs.append(f"{cid}: reuse.decision ∈ {sorted(DECISIONS)}")
        elif r["decision"] in ("reuse", "update") and not r.get("key"): errs.append(f"{cid}: reuse/update requieren reuse.key")
    req = ROOT / "specs" / i / "requirements.md"
    if req.exists():
        wanted = set(re.findall(r"REQ-\d+", req.read_text(encoding="utf-8")))
        covered = {r for c in cases for r in (c.get("req") or [])}
        for r in sorted(wanted - covered): errs.append(f"{r}: sin ningún caso (cobertura)")
        for r in sorted(covered - wanted): errs.append(f"{r}: referenciado pero no existe en requirements.md")
    return errs


# ---------- render ----------
def data_str(c): return "; ".join(f"{k}={v}" for k, v in (c.get("data") or {}).items())


def description(hu, c):
    pre = "\n".join(f"- {x}" for x in c.get("given") or [])
    return (f"Origen: {hu}\nREQ: {', '.join(c['req'])}\nTécnica: {c['technique']}\nPrioridad: {c['priority']}"
            + (f"\nPrecondiciones:\n{pre}" if pre else ""))


def render_gherkin(c, lang="es"):
    g, w, t, y = KW[lang]
    lines = [f"Scenario: {c['title']}" if lang == "en" else f"Escenario: {c['title']}"]
    def block(first, items):
        return [f"  {(first if n == 0 else y)} {x}" for n, x in enumerate(items)]
    given = list(c.get("given") or [])
    if c.get("data"): given.append(f"los datos de prueba son: {data_str(c)}" if lang == "es" else f"the test data is: {data_str(c)}")
    if given: lines += block(g, given)
    lines += block(w, c["when"]) + block(t, c["then"])
    head = "# language: es\n" if lang == "es" else ""
    return head + "\n".join(lines)


def render_steps(c):
    steps = [{"action": a, "data": data_str(c) if n == 0 else "", "result": ""} for n, a in enumerate(c["when"])]
    steps[-1]["result"] = "\n".join(c["then"])
    return steps


def build_test(hu, c, fmt, project, lang="es"):
    labels = sorted({"AIQE", f"AIQE-{c['id']}", f"HU-{hu}", f"tec-{c['technique']}", *map(label, c.get("labels") or [])})
    fields = {"summary": c["title"], "project": {"key": project}, "labels": labels, "description": description(hu, c)}
    if fmt == "manual":
        return {"testtype": "Manual", "fields": fields, "steps": render_steps(c)}
    return {"testtype": "Cucumber", "fields": fields, "gherkin_def": render_gherkin(c, lang)}


# ---------- catálogo ----------
def local_catalog(i, words):
    res = []
    for f in sorted((ROOT / "testcases").glob("*/cases.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        pub = {}
        pf = f.parent / "published.json"
        if pf.exists(): pub = json.loads(pf.read_text(encoding="utf-8"))
        for c in d.get("cases", []):
            hay = " ".join([c.get("title", ""), *c.get("labels", []), *c.get("req", [])]).lower()
            if d.get("hu") == i or any(w.lower() in hay for w in words):
                res.append({"hu": d.get("hu"), "id": c["id"], "title": c["title"], "technique": c.get("technique"),
                            "xray_key": pub.get(c["id"], {}).get("key"), "misma_hu": d.get("hu") == i})
    return res


def jira_search(jql, fields="summary,labels,status", limit=50):
    q = urllib.parse.urlencode({"jql": jql, "maxResults": limit, "fields": fields})
    return net.request_json("GET", f"{net.jira_base()}/rest/api/2/search/jql?{q}", net.jira_headers()).get("issues", [])


def project_of(i): return os.environ.get("XRAY_PROJECT") or i.split("-")[0]
def issuetype(): return os.environ.get("XRAY_TEST_ISSUETYPE", "Test")


def catalog_jql(i, words):
    conds = []
    if story_key(i): conds.append(f'issue in linkedIssues("{jql_str(i)}")')
    conds += [f'text ~ "{jql_str(w)}"' for w in words]
    base = f'project = "{jql_str(project_of(i))}" AND issuetype = "{jql_str(issuetype())}"'
    return base + (f" AND ({' OR '.join(conds)})" if conds else "")


def cmd_catalog(a):
    words = a.text or []
    res = {"local": local_catalog(a.id, words), "jira": [], "jira_status": "omitido (--no-jira)"}
    if not a.no_jira:
        try:
            jql = catalog_jql(a.id, words)
            res["jql"] = jql
            res["jira"] = [{"key": x["key"], "summary": x["fields"]["summary"], "labels": x["fields"].get("labels", [])}
                           for x in jira_search(jql)]
            res["jira_status"] = "ok"
        except SystemExit as e:
            res["jira_status"] = f"ERROR (catálogo de Xray NO consultado): {e}"
    out(res)


# ---------- comandos ----------
def cmd_validate(a):
    errs = validate(a.id, load_cases(a.id))
    out({"id": a.id, "valid": not errs, "errors": errs}); sys.exit(1 if errs else 0)


def cmd_render(a):
    d = load_cases(a.id)
    for c in d["cases"]:
        print(f"--- {c['id']} · {c['title']} [{(c.get('reuse') or {}).get('decision')}]")
        if a.format == "gherkin": print(render_gherkin(c, a.lang))
        else:
            for n, s in enumerate(render_steps(c), 1): print(f"{n}. {s['action']}  | datos: {s['data']}  | resultado: {s['result']}")


def cmd_markdown(a):
    """Genera testcases/<ID>/cases.md (legible para humanos) desde cases.json. Sin red."""
    d = load_cases(a.id)
    all_cases = d["cases"]
    # Los casos con "active": false (Inactivo) no cuentan en resumen, trazabilidad ni detalle: van en su propia tabla.
    cases = [c for c in all_cases if c.get("active") is not False]
    inactive = [c for c in all_cases if c.get("active") is False]
    cell = lambda v: str(v).replace("|", "\\|").replace("\n", " ")
    L = [f"# Casos de prueba · {a.id}", "",
         "> Generado por `python3 tools/testcases.py markdown " + a.id + "` desde `cases.json`. No editar a mano.", ""]
    if inactive:
        L += [f"> **Activos:** {len(cases)} · **Inactivos:** {len(inactive)} (listados al final, en [Casos inactivos](#casos-inactivos)).", ""]
    by_tech, by_req = {}, {}
    for c in cases:
        by_tech[c["technique"]] = by_tech.get(c["technique"], 0) + 1
        for r in c["req"]: by_req.setdefault(r, []).append(c["id"])
    dec = {}
    for c in cases:
        k = (c.get("reuse") or {}).get("decision"); dec[k] = dec.get(k, 0) + 1
    L += ["## Resumen", "", f"**Total:** {len(cases)} · " + " · ".join(f"{k}: {v}" for k, v in dec.items()), "",
          "| Técnica | Casos |", "|---|---|"] + [f"| {t} | {n} |" for t, n in sorted(by_tech.items())] + [""]
    L += ["## Técnica por requisito", "", "| REQ | Técnica | Justificación |", "|---|---|---|"]
    L += [f"| {r['req']} | {r['technique']} | {cell(r['why'])} |" for r in d.get("technique_rationale", [])] + [""]
    L += ["## Trazabilidad REQ → casos", "", "| REQ | Casos |", "|---|---|"]
    key = lambda r: (int(m.group()) if (m := re.search(r"\d+", r)) else 0, r)
    L += [f"| {r} | {', '.join(ids)} |" for r, ids in sorted(by_req.items(), key=lambda kv: key(kv[0]))] + [""]
    L += ["## Índice", "", "| ID | Título | REQ | Técnica | Prioridad | Decisión |", "|---|---|---|---|---|---|"]
    L += [f"| [{c['id']}](#{c['id'].lower()}) | {cell(c['title'])} | {', '.join(c['req'])} | {c['technique']} | "
          f"{c.get('priority', '')} | {(c.get('reuse') or {}).get('decision')} |" for c in cases] + [""]
    L += ["## Detalle", ""]
    for c in cases:
        reuse = c.get("reuse") or {}
        L += [f"### {c['id']}", "", f"**{c['title']}**", "",
              f"- **REQ:** {', '.join(c['req'])} · **Técnica:** {c['technique']} · **Prioridad:** {c.get('priority', '')}",
              f"- **Decisión:** {reuse.get('decision')}" + (f" (`{reuse['key']}`)" if reuse.get("key") else ""),
              f"- **Etiquetas:** {', '.join(c.get('labels', []))}", "", "```gherkin"]
        for kw, part in (("Dado", "given"), ("Cuando", "when"), ("Entonces", "then")):
            for i, s in enumerate(c.get(part, [])): L.append(f"  {kw if i == 0 else 'Y'} {s}")
        L += ["```", ""]
        if c.get("data"):
            L += ["| Dato | Valor |", "|---|---|"] + [f"| {k} | {cell(json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v)} |"
                                                    for k, v in c["data"].items()] + [""]
    if inactive:
        L += ["## Casos inactivos", "", "| ID | Título | Motivo |", "|---|---|---|"]
        L += [f"| {c['id']} | {cell(c['title'])} | {cell(c.get('inactive_reason', ''))} |" for c in inactive] + [""]
    p = cdir(a.id) / "cases.md"
    p.write_text("\n".join(L), encoding="utf-8")
    out({"id": a.id, "markdown": str(p.relative_to(ROOT)), "cases": len(cases), "inactive": len(inactive)})


def xray_base(): return os.environ.get("XRAY_BASE_URL", "https://xray.cloud.getxray.app").rstrip("/")


def xray_token():
    cid, sec = need("XRAY_CLIENT_ID", "XRAY_CLIENT_SECRET")
    return net.request_json("POST", f"{xray_base()}/api/v2/authenticate", payload={"client_id": cid, "client_secret": sec})


def keys_by_label(labels):
    if not labels: return {}
    jql = f'labels in ({", ".join(chr(34) + jql_str(l) + chr(34) for l in labels)})'
    found = {}
    for x in jira_search(jql, "labels"):
        for l in x["fields"].get("labels", []):
            if l in labels: found[l] = x["key"]
    return found


def cmd_publish(a):
    data = load_cases(a.id)
    errs = validate(a.id, data)
    why = history.gate_check(history.load(a.id), "publish")
    plan = {"id": a.id, "format": a.format, "gate_publish": "OK" if not why else why, "validacion": errs or "OK"}
    if errs:
        out(plan); sys.exit(1)
    project = project_of(a.id)
    cases = data["cases"]
    to_create = [c for c in cases if c["reuse"]["decision"] == "new"]
    to_link = [c for c in cases if c["reuse"]["decision"] == "reuse"]
    manual_update = [c["id"] for c in cases if c["reuse"]["decision"] == "update"]
    pubf = cdir(a.id) / "published.json"
    published = json.loads(pubf.read_text(encoding="utf-8")) if pubf.exists() else {}
    to_create = [c for c in to_create if c["id"] not in published]  # idempotencia local
    plan.update(proyecto=project, crear=[c["id"] for c in to_create],
                solo_vincular_existentes=[f"{c['id']}→{c['reuse']['key']}" for c in to_link],
                actualizar_manualmente=manual_update, ya_publicados=sorted(published),
                historia_a_vincular=story_key(a.id))
    if not a.apply:
        plan["modo"] = "SIMULACIÓN (usa --apply para publicar)"
        plan["payload_ejemplo"] = build_test(a.id, to_create[0], a.format, project, a.lang) if to_create else None
        out(plan); sys.exit(0 if not why else 1)
    if why:
        out(plan); sys.exit(1)
    # idempotencia remota: ¿ya existen por etiqueta?
    lab = {c["id"]: f"AIQE-{c['id']}" for c in to_create}
    already = keys_by_label(list(lab.values()))
    for cid, l in lab.items():
        if l in already: published[cid] = {"key": already[l], "format": a.format}
    to_create = [c for c in to_create if c["id"] not in published]
    if to_create:
        tok = xray_token()
        job = net.request_json("POST", f"{xray_base()}/api/v2/import/test/bulk", {"Authorization": f"Bearer {tok}"},
                               [build_test(a.id, c, a.format, project, a.lang) for c in to_create], timeout=60)
        jid = job.get("jobId")
        for _ in range(40):
            st = net.request_json("GET", f"{xray_base()}/api/v2/import/test/bulk/{jid}", {"Authorization": f"Bearer {tok}"})
            if st.get("status") not in ("pending", "working"): break
            time.sleep(2)
        plan["xray_job"] = {"id": jid, "status": st.get("status"), "errors": (st.get("result") or {}).get("errors")}
        created = keys_by_label([f"AIQE-{c['id']}" for c in to_create])
        for c in to_create:
            k = created.get(f"AIQE-{c['id']}")
            if k: published[c["id"]] = {"key": k, "format": a.format}
    # vincular a la historia (cobertura de requisito en Xray)
    story, linked = story_key(a.id), []
    if story:
        have = {(l.get("outwardIssue") or l.get("inwardIssue"))["key"] for l in
                net.request_json("GET", f"{net.jira_base()}/rest/api/2/issue/{story}?fields=issuelinks",
                                 net.jira_headers())["fields"].get("issuelinks", []) if (l.get("outwardIssue") or l.get("inwardIssue"))}
        targets = [v["key"] for v in published.values()] + [c["reuse"]["key"] for c in to_link]
        for k in sorted(set(targets) - have):
            net.request_json("POST", f"{net.jira_base()}/rest/api/2/issueLink", net.jira_headers(), {
                "type": {"name": os.environ.get("XRAY_LINK_TYPE", "Test")},
                "inwardIssue": {"key": story}, "outwardIssue": {"key": k}})
            linked.append(k)
    pubf.write_text(json.dumps(published, ensure_ascii=False, indent=2), encoding="utf-8")
    plan.update(modo="APLICADO", publicados=published, vinculados_a_historia=linked,
                sin_crear=[c["id"] for c in to_create if c["id"] not in published])
    out(plan)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="c", required=True)
    s = sp.add_parser("catalog"); s.add_argument("id"); s.add_argument("--text", nargs="*"); s.add_argument("--no-jira", action="store_true"); s.set_defaults(f=cmd_catalog)
    s = sp.add_parser("validate"); s.add_argument("id"); s.set_defaults(f=cmd_validate)
    s = sp.add_parser("markdown"); s.add_argument("id"); s.set_defaults(f=cmd_markdown)
    for n, f in (("render", cmd_render), ("publish", cmd_publish)):
        s = sp.add_parser(n); s.add_argument("id")
        s.add_argument("--format", required=True, choices=["manual", "gherkin"])
        s.add_argument("--lang", default="es", choices=["es", "en"])
        if n == "publish": s.add_argument("--apply", action="store_true")
        s.set_defaults(f=f)
    a = ap.parse_args(); load_env(); a.f(a)


if __name__ == "__main__":
    main()
