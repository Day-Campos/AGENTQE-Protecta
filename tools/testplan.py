#!/usr/bin/env python3
"""Publica en Jira (NO Xray) un Plan de Pruebas con subtareas de estrategia y de casos.

Modelo (configurable en .env, ver .env.example · sección "Jira Plan de Pruebas"):
  - Issue tipo "Plan de Pruebas" (JIRA_TESTPLAN_ISSUETYPE): se crea cuando el plan (qa-plan) está aprobado.
  - Subtarea "Estrategia de pruebas": pasa a estado LISTO cuando qa-plan está aprobado y vigente.
  - Una subtarea por caso de prueba: nace EN CURSO; pasa a LISTO cuando test-cases está aprobado
    (qa-reviewer APPROVED + history.py approve, la conformidad de los tres amigos); un caso marcado
    `"active": false` en cases.json pasa a INACTIVO.
  - Campo "Resultado" (JIRA_RESULTADO_FIELD) de cada subtarea de caso: EXITOSO si la ejecución (manual
    o automatizada) pasa, FALLIDO si no da el resultado esperado. Se fija con el subcomando `result`.

Uso (SIMULACIÓN por defecto; --apply escribe en Jira, solo con confirmación humana):
  python3 tools/testplan.py catalog <ID> [--text w ..] [--comp c ..]  # subtareas ya publicadas para REUTILIZAR, por componente
  python3 tools/testplan.py publish <ID>            # muestra el plan de acciones, no escribe
  python3 tools/testplan.py publish <ID> --apply    # crea/actualiza el Plan, subtareas y estados
  python3 tools/testplan.py result  <ID> <caso> exitoso|fallido [--apply]   # fija el campo Resultado
  python3 tools/testplan.py status  <ID>            # qué existe ya en Jira (published-jira.json)
  python3 tools/testplan.py refresh <ID> [--apply] [--only KEY ..] [--preview caso]
                                                    # reescribe descripciones publicadas (formato Jira + resultados)

Componente = labels funcionales del caso (login, resultados, ia...). Al publicar se añaden a la subtarea
como `comp-<label>`; `catalog` los usa para comparar y reutilizar casos entre HUs de todo el proyecto.

Idempotente: etiquetas AIQE-PLAN-<ID>, AIQE-STRAT-<ID>, AIQE-<caso>, y testcases/<ID>/published-jira.json.
Credenciales y nombres de tu Jira en .env (JIRA_*). Nunca imprime tokens.
"""
import argparse, json, os, re, sys, urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import net
import history
from env import load_env, need

ROOT = history.ROOT
JIRA_KEY = re.compile(r"^[A-Z][A-Z0-9]+-\d+$")

try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass


def out(o): print(json.dumps(o, ensure_ascii=False, indent=2))
def cdir(i): return ROOT / "testcases" / i
def jql_str(s): return s.replace("\\", "\\\\").replace('"', '\\"')
def story_key(i): return i if JIRA_KEY.match(i) and not i.upper().startswith("ADO-") else None


# ---------- configuración (nombres exactos de tu Jira) ----------
def project_of(i): return os.environ.get("JIRA_PROJECT") or i.split("-")[0]
def testplan_type(): return os.environ.get("JIRA_TESTPLAN_ISSUETYPE", "Plan de Pruebas")
def subtask_type(): return os.environ.get("JIRA_SUBTASK_ISSUETYPE", "Subtarea")
def st_encurso(): return os.environ.get("JIRA_STATUS_ENCURSO", "En curso")
def st_listo(): return os.environ.get("JIRA_STATUS_LISTO", "Listo")
def st_inactivo(): return os.environ.get("JIRA_STATUS_INACTIVO", "Inactivo")
def resultado_field(): return os.environ.get("JIRA_RESULTADO_FIELD")
def resultado_val(ok): return os.environ.get("JIRA_RESULTADO_EXITOSO", "Exitoso") if ok else os.environ.get("JIRA_RESULTADO_FALLIDO", "Fallido")


def load_cases(i):
    f = cdir(i) / "cases.json"
    if not f.exists(): raise SystemExit(f"No existe {f.relative_to(ROOT)} (diseña los casos primero)")
    return json.loads(f.read_text(encoding="utf-8"))


def pubfile(i): return cdir(i) / "published-jira.json"
def load_pub(i):
    p = pubfile(i)
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {"plan": None, "estrategia": None, "cases": {}}
def save_pub(i, pub): pubfile(i).write_text(json.dumps(pub, ensure_ascii=False, indent=2), encoding="utf-8")


def is_inactive(c): return c.get("active") is False or str(c.get("status", "")).lower() in ("inactivo", "inactive")
def case_label(cid): return f"AIQE-{cid}"
def plan_label(i): return f"AIQE-PLAN-{i}"
def strat_label(i): return f"AIQE-STRAT-{i}"

# Componente = labels funcionales del caso (login, resultados, busqueda, ia...).
# Se publican en la subtarea como `comp-<label>` para poder comparar y reutilizar por componente en Jira.
def slug_label(s): return re.sub(r"[^A-Za-z0-9_-]+", "-", str(s).strip()).strip("-").lower()
def comp_label(l): return f"comp-{slug_label(l)}"
def case_comp_labels(c): return sorted({comp_label(l) for l in (c.get("labels") or []) if slug_label(l)})
def is_case_subtask(labels): return any(l.startswith("AIQE-TC-") or l.startswith("comp-") for l in labels)


# ---------- Jira REST v2 ----------
def jbase(): return net.jira_base()
def jhdr(): return net.jira_headers()


def jira_search(jql, fields="summary,labels,status", limit=50):
    q = urllib.parse.urlencode({"jql": jql, "maxResults": limit, "fields": fields})
    return net.request_json("GET", f"{jbase()}/rest/api/2/search/jql?{q}", jhdr()).get("issues", [])


def find_by_label(label, project):
    for x in jira_search(f'project = "{jql_str(project)}" AND labels = "{jql_str(label)}"', "summary,status", 1):
        return x["key"]
    return None


def issue_status(key):
    r = net.request_json("GET", f"{jbase()}/rest/api/2/issue/{key}?fields=status", jhdr())
    return (r.get("fields", {}).get("status") or {}).get("name")


def create_issue(project, issuetype, summary, description, labels, parent=None):
    fields = {"project": {"key": project}, "issuetype": {"name": issuetype},
              "summary": summary[:250], "description": description or "", "labels": labels}
    if parent: fields["parent"] = {"key": parent}
    r = net.request_json("POST", f"{jbase()}/rest/api/2/issue", jhdr(), {"fields": fields})
    return r["key"]


def add_labels(key, labels):
    """Añade labels sin borrar los existentes (idempotente)."""
    labels = [l for l in labels if l]
    if not labels: return
    net.request_json("PUT", f"{jbase()}/rest/api/2/issue/{key}", jhdr(),
                     {"update": {"labels": [{"add": l} for l in labels]}})


def transition_to(key, status_name):
    """Mueve el issue al estado `status_name` por nombre. Devuelve ('ok'|'ya'|'sin-transicion', detalle)."""
    cur = issue_status(key)
    if cur and cur.lower() == status_name.lower():
        return "ya", f"{key} ya está en '{status_name}'"
    ts = net.request_json("GET", f"{jbase()}/rest/api/2/issue/{key}/transitions", jhdr()).get("transitions", [])
    for t in ts:
        if (t.get("to", {}).get("name", "") or "").lower() == status_name.lower():
            net.request_json("POST", f"{jbase()}/rest/api/2/issue/{key}/transitions", jhdr(), {"transition": {"id": t["id"]}})
            return "ok", f"{key}: '{cur}' → '{status_name}'"
    disponibles = [t.get("to", {}).get("name") for t in ts]
    return "sin-transicion", f"{key}: no hay transición a '{status_name}' desde '{cur}' (disponibles: {disponibles})"


def set_resultado(key, ok):
    field = resultado_field()
    if not field: raise SystemExit("Falta JIRA_RESULTADO_FIELD en .env (id del campo personalizado 'Resultado')")
    net.request_json("PUT", f"{jbase()}/rest/api/2/issue/{key}", jhdr(), {"fields": {field: {"value": resultado_val(ok)}}})


def link_to_story(story, key, link_type):
    net.request_json("POST", f"{jbase()}/rest/api/2/issueLink", jhdr(),
                     {"type": {"name": link_type}, "inwardIssue": {"key": story}, "outwardIssue": {"key": key}})


# ---------- descripciones ----------
JIRA_MAX_DESC = 60000  # Jira rechaza descripciones de más de 65535 caracteres


def fit_description(text, origen):
    if len(text) <= JIRA_MAX_DESC: return text
    nota = (f"\n\n[...] Texto recortado por el límite de Jira ({len(text)} caracteres). "
            f"Documento completo: {origen}")
    corte = text.rfind("\n", 0, JIRA_MAX_DESC - len(nota))
    return text[:corte if corte > 0 else JIRA_MAX_DESC - len(nota)] + nota


# Las descripciones usan el formato wiki de Jira (API v2): h3., tablas ||cab||, viñetas *, listas #.
def wiki_text(s):
    """Escapa los caracteres que Jira interpreta como enlaces o macros."""
    s = str(s)
    for ch in "[]{}":
        s = s.replace(ch, "\\" + ch)
    return s


def wiki_cell(s):
    s = wiki_text(s).replace("|", "/").replace("\n", " ").strip()
    return s or " "


def wiki_table(head, rows):
    L = ["||" + "||".join(wiki_cell(h) for h in head) + "||"]
    L += ["|" + "|".join(wiki_cell(c) for c in r) + "|" for r in rows]
    return L


def md_to_wiki(md):
    """Conversión básica de Markdown a formato wiki de Jira (títulos, tablas, viñetas, negrita, código y enlaces)."""
    out_l, lines, i = [], md.splitlines(), 0
    def inline(t):
        t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", lambda m: f"@@L{m.group(1)}|{m.group(2)}@@R", t)
        t = wiki_text(t).replace("@@L", "[").replace("@@R", "]")
        t = re.sub(r"`([^`]+)`", r"{{\1}}", t)
        t = re.sub(r"\*\*([^*]+)\*\*", r"*\1*", t)
        return t
    while i < len(lines):
        ln = lines[i]
        m = re.match(r"^(#{1,6})\s+(.*)", ln)
        if m:
            out_l.append(f"h{min(len(m.group(1)) + 1, 6)}. {inline(m.group(2))}"); i += 1; continue
        if ln.lstrip().startswith("|"):
            rows = []
            while i < len(lines) and lines[i].lstrip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{2,}:?", c) for c in cells if c): rows.append(cells)
                i += 1
            if rows:
                out_l.append("||" + "||".join(inline(c) or " " for c in rows[0]) + "||")
                out_l += ["|" + "|".join(inline(c) or " " for c in r) + "|" for r in rows[1:]]
            continue
        m = re.match(r"^(\s*)[-*]\s+(.*)", ln)
        if m:
            out_l.append("*" * (len(m.group(1)) // 2 + 1) + " " + inline(m.group(2))); i += 1; continue
        m = re.match(r"^(\s*)\d+\.\s+(.*)", ln)
        if m:
            out_l.append("#" * (len(m.group(1)) // 2 + 1) + " " + inline(m.group(2))); i += 1; continue
        out_l.append(inline(ln)); i += 1
    return "\n".join(out_l)


def strategy_file(i): return ROOT / "specs" / i / "qa-strategy.md"


def read_strategy(i):
    """Descripción de la subtarea de estrategia: el resumen para Jira (specs/<ID>/qa-strategy-jira.txt, en
    formato wiki) si existe; si no, la estrategia convertida a wiki. El documento completo va como adjunto."""
    resumen = ROOT / "specs" / i / "qa-strategy-jira.txt"
    if resumen.exists():
        txt = resumen.read_text(encoding="utf-8")
    elif strategy_file(i).exists():
        txt = md_to_wiki(strategy_file(i).read_text(encoding="utf-8"))
    else:
        return "(Falta specs/<ID>/qa-strategy.md)"
    return fit_description(txt, f"specs/{i}/qa-strategy.md (adjunto en esta subtarea)")


def load_executions(i):
    """Ejecuciones registradas por caso (testcases/<ID>/executions.json), para mostrarlas en la descripción."""
    f = cdir(i) / "executions.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}


def save_executions(i, exe): (cdir(i) / "executions.json").write_text(json.dumps(exe, ensure_ascii=False, indent=2), encoding="utf-8")


ETIQUETAS = {"tipo_documento": "Tipo de documento", "nro_documento": "Nro. de documento", "oficina_comercial": "Oficina Comercial",
             "propuesta_salud": "Propuesta Salud", "propuesta_pension": "Propuesta Pensión", "sub_actividad": "Sub Actividades",
             "actividad": "Actividad a Realizar", "tipo_tasa": "Tipo de Tasa", "tarifario_pension": "Tarifario Pensión",
             "tarifario_salud": "Tarifario Salud", "prima_ms": "Prima MS", "prima_mp": "Prima MP",
             "administrativo_trabajadores": "Administrativo · trabajadores", "administrativo_planilla": "Administrativo · planilla",
             "obrero_trabajadores": "Obrero · trabajadores", "obrero_planilla": "Obrero · planilla",
             "obrero_alto_riesgo_trabajadores": "Obrero Alto Riesgo · trabajadores",
             "obrero_alto_riesgo_planilla": "Obrero Alto Riesgo · planilla", "ubicacion": "Ubicación",
             "trabajos_en_mina": "Trabajos en Mina", "fila_base": "Fila base"}


def pretty_key(k): return ETIQUETAS.get(k) or str(k).replace("_", " ").strip().capitalize()


def case_description(c, exe=None):
    activo = not is_inactive(c)
    comps = ", ".join(c.get("labels") or []) or "—"
    L = ["h3. Datos generales"]
    L += wiki_table(["Caso", "Técnica", "Prioridad", "Requisitos", "Componentes", "Estado del caso"],
                    [[c["id"], c.get("technique", ""), c.get("priority", ""), ", ".join(c.get("req", [])), comps,
                      "Activo" if activo else "Inactivo"]])
    if not activo:
        L += ["", "{panel:title=Caso inactivo|borderColor=#c1c7d0|titleBGColor=#f4f5f7|bgColor=#fafbfc}",
              wiki_text(c.get("inactive_reason") or "Marcado como inactivo en cases.json."), "{panel}"]
    for titulo, parte, viñeta in (("Precondiciones", "given", "*"), ("Pasos", "when", "#"), ("Resultado esperado", "then", "*")):
        items = c.get(parte) or []
        if items:
            L += ["", f"h3. {titulo}"] + [f"{viñeta} {wiki_text(s)}" for s in items]
    if c.get("data"):
        L += ["", "h3. Datos de prueba"] + wiki_table(["Campo", "Valor"], [[pretty_key(k), v] for k, v in c["data"].items()])
    L += ["", "h3. Resultado de la ejecución"]
    if exe:
        ok = str(exe.get("resultado", "")).lower() == "exitoso"
        icono = "(/) *Exitoso*" if ok else "(x) *Fallido*"
        L += wiki_table(["Fecha", "Tipo de ejecución", "Resultado", "Cotización(es)", "Script"],
                        [[exe.get("fecha", ""), exe.get("tipo", ""), "@@RES@@", exe.get("evidencia", "—"), exe.get("script", "—")]])
        L[-1] = L[-1].replace("@@RES@@", icono)
        if exe.get("nota"):
            L += ["", f"_Nota:_ {wiki_text(exe['nota'])}"]
    else:
        L += ["Sin ejecución registrada." if activo else "No se ejecuta (caso inactivo)."]
    return "\n".join(L)


def plan_description(i, cases, pub, exe):
    act = [c for c in cases if not is_inactive(c)]
    ok = sum(1 for c in act if str((exe.get(c["id"]) or {}).get("resultado", "")).lower() == "exitoso")
    ko = sum(1 for c in act if str((exe.get(c["id"]) or {}).get("resultado", "")).lower() == "fallido")
    L = [f"h2. Plan de Pruebas · {i}", f"Historia de usuario: {i}" if story_key(i) else "", "",
         "h3. Resumen"]
    L += wiki_table(["Casos totales", "Activos", "Inactivos", "Exitosos", "Fallidos", "Sin ejecutar"],
                    [[len(cases), len(act), len(cases) - len(act), ok, ko, len(act) - ok - ko]])
    L += ["", "h3. Casos activos"]
    rows = []
    for c in act:
        r = str((exe.get(c["id"]) or {}).get("resultado", "")).lower()
        rows.append([c["id"], (pub["cases"].get(c["id"]) or {}).get("key", "—"), c["title"], c.get("priority", ""),
                     "@@OK@@" if r == "exitoso" else ("@@KO@@" if r == "fallido" else "Sin ejecutar")])
    L += [x.replace("@@OK@@", "(/) Exitoso").replace("@@KO@@", "(x) Fallido") for x in wiki_table(
        ["Caso", "Subtarea", "Título", "Prioridad", "Resultado"], rows)]
    L += ["", "h3. Estrategia",
          f"Subtarea {pub.get('estrategia') or '—'}: resumen de la estrategia y el documento completo adjunto.",
          "", f"_Los {len(cases) - len(act)} casos inactivos se conservan como subtareas en estado Inactivo, "
              "con el motivo en su descripción._"]
    return "\n".join(x for x in L if x is not None)


def attach_file(key, path):
    """Adjunta un archivo al issue (si no hay ya un adjunto con el mismo nombre)."""
    import uuid, urllib.request
    r = net.request_json("GET", f"{jbase()}/rest/api/2/issue/{key}?fields=attachment", jhdr())
    if any(a.get("filename") == path.name for a in (r.get("fields", {}).get("attachment") or [])):
        return "ya"
    b = uuid.uuid4().hex
    body = (f"--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{path.name}\"\r\n"
            f"Content-Type: text/markdown\r\n\r\n").encode("utf-8") + path.read_bytes() + f"\r\n--{b}--\r\n".encode()
    h = {**jhdr(), "X-Atlassian-Token": "no-check", "Content-Type": f"multipart/form-data; boundary={b}", "Accept": "application/json"}
    req = urllib.request.Request(f"{jbase()}/rest/api/2/issue/{key}/attachments", data=body, method="POST", headers=h)
    try:
        with urllib.request.urlopen(req, timeout=60): return "ok"
    except urllib.error.HTTPError as e:
        raise SystemExit(f"HTTP {e.code} al adjuntar {path.name} en {key}")


def set_description(key, text):
    net.request_json("PUT", f"{jbase()}/rest/api/2/issue/{key}", jhdr(), {"fields": {"description": text}})


# ---------- comandos ----------
def stage_ok(m, stage):
    st, d = history.stage_status(m, stage)
    return st == "ok", d


def cmd_publish(a):
    m = history.load(a.id)
    data = load_cases(a.id)
    project = project_of(a.id)
    pub = load_pub(a.id)
    qa_ok, qa_d = stage_ok(m, "qa-plan")
    tc_ok, tc_d = stage_ok(m, "test-cases")
    cases = data["cases"]

    plan_actions, acciones = [], []
    plan = {"id": a.id, "proyecto": project, "jira": jbase() if os.environ.get("JIRA_BASE_URL") else "(JIRA_BASE_URL no definido)",
            "tipos": {"plan": testplan_type(), "subtarea": subtask_type()},
            "estados": {"en_curso": st_encurso(), "listo": st_listo(), "inactivo": st_inactivo()},
            "compuertas": {"qa-plan": "OK" if qa_ok else qa_d, "test-cases": "OK" if tc_ok else tc_d}}

    # 1) Plan de Pruebas (requiere qa-plan aprobado)
    if not qa_ok:
        plan["bloqueo"] = f"El Plan de Pruebas no se crea hasta aprobar qa-plan: {qa_d}"
        plan["modo"] = "SIMULACIÓN" if not a.apply else "DETENIDO"
        out(plan); sys.exit(1)
    plan_key = pub.get("plan") or find_by_label(plan_label(a.id), project)
    if plan_key: acciones.append(f"Plan ya existe: {plan_key}")
    else: plan_actions.append(("crear-plan", f"Crear '{testplan_type()}' · {a.id}"))

    # 2) Estrategia (subtarea → LISTO con qa-plan aprobado)
    strat_key = pub.get("estrategia") or (find_by_label(strat_label(a.id), project) if plan_key else None)
    if strat_key: acciones.append(f"Estrategia: {strat_key} → '{st_listo()}'")
    else: plan_actions.append(("crear-estrategia", f"Crear subtarea 'Estrategia de pruebas' → '{st_listo()}'"))

    # 3) Casos (subtareas: EN CURSO / LISTO / INACTIVO)
    for c in cases:
        cid = c["id"]
        key = (pub["cases"].get(cid) or {}).get("key") or (find_by_label(case_label(cid), project) if plan_key else None)
        destino = st_inactivo() if is_inactive(c) else (st_listo() if tc_ok else st_encurso())
        if key: acciones.append(f"Caso {cid}: {key} → '{destino}'")
        else: plan_actions.append((f"crear-caso:{cid}", f"Crear subtarea caso {cid} → '{destino}'"))

    plan["acciones_pendientes"] = [d for _, d in plan_actions]
    plan["acciones_sobre_existentes"] = acciones
    plan["componentes"] = sorted({l for c in cases for l in case_comp_labels(c)})
    if not tc_ok:
        plan["nota_casos"] = f"Los casos quedan en '{st_encurso()}' (test-cases no aprobado: {tc_d})"

    if not a.apply:
        plan["modo"] = "SIMULACIÓN (usa --apply para escribir en Jira)"
        out(plan); sys.exit(0)

    # -------- APPLY --------
    aplicado = {"transiciones": [], "creados": {}, "errores": []}
    exe = load_executions(a.id)
    story = story_key(a.id)
    link_type = os.environ.get("JIRA_LINK_TYPE", "Relates")

    # Plan
    if not plan_key:
        desc = f"Plan de Pruebas de {a.id}." + (f"\nHistoria: {story}" if story else "")
        plan_key = create_issue(project, testplan_type(), f"Plan de Pruebas · {a.id}", desc, ["AIQE", plan_label(a.id)])
        aplicado["creados"]["plan"] = plan_key
        if story:
            try: link_to_story(story, plan_key, link_type)
            except SystemExit as e: aplicado["errores"].append(f"link historia: {e}")
    pub["plan"] = plan_key
    save_pub(a.id, pub)

    # Estrategia → LISTO
    if not strat_key:
        strat_key = create_issue(project, subtask_type(), f"Estrategia de pruebas · {a.id}",
                                 read_strategy(a.id), ["AIQE", strat_label(a.id)], parent=plan_key)
        aplicado["creados"]["estrategia"] = strat_key
        if strategy_file(a.id).exists():
            try: attach_file(strat_key, strategy_file(a.id))
            except SystemExit as e: aplicado["errores"].append(f"adjunto estrategia: {e}")
    pub["estrategia"] = strat_key
    save_pub(a.id, pub)
    _, d = transition_to(strat_key, st_listo()); aplicado["transiciones"].append(d)

    # Casos
    for c in cases:
        cid = c["id"]
        key = (pub["cases"].get(cid) or {}).get("key") or find_by_label(case_label(cid), project)
        comp = case_comp_labels(c)
        if not key:
            key = create_issue(project, subtask_type(), f"{c['title']} [{cid}]",
                               fit_description(case_description(c, exe.get(cid)), f"testcases/{a.id}/cases.json"),
                               ["AIQE", case_label(cid), f"HU-{a.id}", *comp], parent=plan_key)
            aplicado["creados"].setdefault("casos", {})[cid] = key
        else:
            # backfill: asegura los labels de componente en subtareas ya publicadas
            try: add_labels(key, comp)
            except Exception as e: aplicado["errores"].append(f"labels {cid}: {e}")
        pub["cases"][cid] = {"key": key}
        destino = st_inactivo() if is_inactive(c) else (st_listo() if tc_ok else st_encurso())
        _, d = transition_to(key, destino); aplicado["transiciones"].append(d)
        save_pub(a.id, pub)  # guarda el avance: si algo falla, la siguiente ejecución no duplica

    save_pub(a.id, pub)
    try: set_description(plan_key, fit_description(plan_description(a.id, cases, pub, exe), f"testcases/{a.id}/cases.json"))
    except SystemExit as e: aplicado["errores"].append(f"descripción del plan: {e}")
    plan["modo"] = "APLICADO"; plan["resultado"] = aplicado; plan["published_jira"] = str(pubfile(a.id).relative_to(ROOT))
    out(plan)


def cmd_result(a):
    pub = load_pub(a.id)
    key = (pub["cases"].get(a.case) or {}).get("key")
    if not key: raise SystemExit(f"El caso {a.case} no está publicado aún (ejecuta `publish --apply`)")
    ok = a.resultado == "exitoso"
    plan = {"id": a.id, "caso": a.case, "issue": key, "campo": resultado_field() or "(JIRA_RESULTADO_FIELD no definido)",
            "valor": resultado_val(ok)}
    if not a.apply:
        plan["modo"] = "SIMULACIÓN (usa --apply para escribir)"; out(plan); sys.exit(0)
    set_resultado(key, ok)
    exe = load_executions(a.id)
    e = exe.get(a.case) or {}
    e.update({"resultado": "exitoso" if ok else "fallido"})
    e.setdefault("fecha", __import__("datetime").date.today().isoformat())
    e.setdefault("tipo", "Manual")
    exe[a.case] = e; save_executions(a.id, exe)
    c = next((x for x in load_cases(a.id)["cases"] if x["id"] == a.case), None)
    if c: set_description(key, fit_description(case_description(c, e), f"testcases/{a.id}/cases.json"))
    plan["modo"] = "APLICADO"; out(plan)


def cmd_refresh(a):
    """Reescribe en Jira las descripciones ya publicadas (Plan, Estrategia y casos) con el formato actual,
    incluye el resultado de las ejecuciones (executions.json) y adjunta la estrategia completa."""
    pub = load_pub(a.id)
    if not pub.get("plan"): raise SystemExit("No hay nada publicado aún (ejecuta `publish --apply`)")
    cases = load_cases(a.id)["cases"]; exe = load_executions(a.id)
    acciones = [f"Plan {pub['plan']}: descripción (resumen, casos activos y resultados)"]
    if pub.get("estrategia"):
        acciones.append(f"Estrategia {pub['estrategia']}: descripción en formato Jira + adjunto {strategy_file(a.id).name}")
    acciones.append(f"Casos: {sum(1 for c in cases if (pub['cases'].get(c['id']) or {}).get('key'))} descripciones "
                    f"({sum(1 for c in cases if exe.get(c['id']))} con resultado de ejecución)")
    res = {"id": a.id, "acciones": acciones}
    if a.only: res["solo"] = a.only
    if not a.apply:
        res["modo"] = "SIMULACIÓN (usa --apply para escribir en Jira)"
        if a.preview:
            c = next(x for x in cases if x["id"] == a.preview)
            res["vista_previa"] = case_description(c, exe.get(c["id"]))
        out(res); sys.exit(0)
    errores, hechos = [], 0
    def want(k): return not a.only or k in a.only
    if want(pub["plan"]):
        try: set_description(pub["plan"], fit_description(plan_description(a.id, cases, pub, exe), f"testcases/{a.id}/cases.json")); hechos += 1
        except SystemExit as e: errores.append(f"plan: {e}")
    if pub.get("estrategia") and want(pub["estrategia"]):
        try:
            set_description(pub["estrategia"], read_strategy(a.id)); hechos += 1
            if strategy_file(a.id).exists(): attach_file(pub["estrategia"], strategy_file(a.id))
        except SystemExit as e: errores.append(f"estrategia: {e}")
    for c in cases:
        key = (pub["cases"].get(c["id"]) or {}).get("key")
        if not key or not want(key): continue
        try: set_description(key, fit_description(case_description(c, exe.get(c["id"])), f"testcases/{a.id}/cases.json")); hechos += 1
        except SystemExit as e: errores.append(f"{c['id']}: {e}")
    res.update({"modo": "APLICADO", "issues_actualizados": hechos, "errores": errores}); out(res)


def cmd_status(a):
    pub = load_pub(a.id)
    out({"id": a.id, "published_jira": str(pubfile(a.id).relative_to(ROOT)) if pubfile(a.id).exists() else None,
         "plan": pub.get("plan"), "estrategia": pub.get("estrategia"), "casos": pub.get("cases")})


def cmd_catalog(a):
    """Casos ya publicados (subtareas de Plan de Pruebas) para REUTILIZAR, comparados por componente (labels).
    Busca en TODO el proyecto, no solo en la HU actual."""
    from collections import defaultdict
    project = project_of(a.id)
    jql = None
    try:
        conds = [f'project = "{jql_str(project)}"', f'issuetype = "{jql_str(subtask_type())}"', 'labels = "AIQE"']
        for w in (a.text or []): conds.append(f'text ~ "{jql_str(w)}"')
        for cp in (a.comp or []): conds.append(f'labels = "{jql_str(comp_label(cp))}"')
        jql = " AND ".join(conds) + " ORDER BY key ASC"
        issues = jira_search(jql, "summary,labels,status", limit=100)
        status = "ok"
    except Exception as e:
        issues, status = [], f"ERROR (catálogo Jira NO consultado): {e}"
    cands, by_comp = [], defaultdict(list)
    for x in issues:
        labels = x["fields"].get("labels", [])
        if not is_case_subtask(labels): continue  # descarta la subtarea de estrategia
        comps = sorted(l[len("comp-"):] for l in labels if l.startswith("comp-"))
        hu = next((l[len("HU-"):] for l in labels if l.startswith("HU-")), None)
        cands.append({"key": x["key"], "summary": x["fields"]["summary"], "componentes": comps,
                      "hu": hu, "estado": (x["fields"].get("status") or {}).get("name"),
                      "misma_hu": hu == a.id})
        for cc in (comps or ["(sin-componente)"]): by_comp[cc].append(x["key"])
    out({"id": a.id, "proyecto": project, "jql": jql, "jira_status": status, "total": len(cands),
         "por_componente": {k: v for k, v in sorted(by_comp.items())}, "candidatos": cands,
         "nota": "Compara por 'componentes' (labels) e intención. Decide reuse/update/new y registra reuse.key. "
                 "Las subtareas sin label comp- se publicaron antes de esta función; re-publica con --apply para backfill."})


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="c", required=True)
    s = sp.add_parser("publish"); s.add_argument("id"); s.add_argument("--apply", action="store_true"); s.set_defaults(f=cmd_publish)
    s = sp.add_parser("result"); s.add_argument("id"); s.add_argument("case"); s.add_argument("resultado", choices=["exitoso", "fallido"])
    s.add_argument("--apply", action="store_true"); s.set_defaults(f=cmd_result)
    s = sp.add_parser("refresh"); s.add_argument("id"); s.add_argument("--apply", action="store_true")
    s.add_argument("--only", nargs="*", help="solo estas claves de Jira"); s.add_argument("--preview", help="caso para vista previa")
    s.set_defaults(f=cmd_refresh)
    s = sp.add_parser("status"); s.add_argument("id"); s.set_defaults(f=cmd_status)
    s = sp.add_parser("catalog"); s.add_argument("id"); s.add_argument("--text", nargs="*"); s.add_argument("--comp", nargs="*"); s.set_defaults(f=cmd_catalog)
    a = ap.parse_args(); load_env(); a.f(a)


if __name__ == "__main__":
    main()
