"""Gemini-powered and deterministic fallback orchestrator for DS2 EcoPulse."""

from __future__ import annotations

import asyncio
import logging
import re
from typing import Any

from backend.agent.tools import (
    build_gemini_tools,
    check_data_quality,
    compare_datasets,
    execute_tool,
    fetch_dataset,
    list_available_datasets,
)
from backend.config.settings import load_datasets, settings

logger = logging.getLogger(__name__)

SUPPORTED_LANGUAGES: tuple[str, ...] = ("en", "el", "sl", "ro")
SUPPORTED_PERSONAS: tuple[str, ...] = ("field_operator", "city_officer", "analyst")

_LANGUAGE_METADATA: dict[str, dict[str, str]] = {
    "en": {"name": "English", "native": "English"},
    "el": {"name": "Greek", "native": "Ελληνικά"},
    "sl": {"name": "Slovenian", "native": "Slovenščina"},
    "ro": {"name": "Romanian", "native": "Română"},
}

_PERSONA_INSTRUCTIONS: dict[str, str] = {
    "field_operator": (
        "Persona: Field Operator (farmer, irrigation technician, water/air station engineer). "
        "Use clear, practical, non-technical language. Avoid JSON or API jargon. "
        "Highlight what is happening right now, sensor/data reliability warnings, and immediate concrete field actions."
    ),
    "city_officer": (
        "Persona: City Officer (municipal operations lead, public sustainability & compliance manager). "
        "Focus on service continuity, public impact, agreement/source accountability, operational risks, and resource prioritization."
    ),
    "analyst": (
        "Persona: Data Analyst (telemetry & dataspace specialist). "
        "Provide statistical precision (min, max, mean, median, std), exact record/missing/stale/outlier counts, "
        "schema-level observations, and quantitative cross-pilot deltas."
    ),
}

_DOMAIN_KEYWORDS: dict[str, set[str]] = {
    "agriculture": {
        "agri",
        "agriculture",
        "farm",
        "farmer",
        "irrigation",
        "crop",
        "soil",
        "moisture",
        "field",
        "γεωργ",
        "άρδευ",
        "έδαφ",
        "kmetij",
        "namak",
        "agricul",
        "iriga",
    },
    "environment": {
        "air",
        "urban",
        "pollution",
        "pm25",
        "pm2.5",
        "no2",
        "emission",
        "environment",
        "station",
        "αέρ",
        "ρύπανσ",
        "περιβάλ",
        "zrak",
        "okolj",
        "aer",
        "mediu",
    },
    "water": {
        "water",
        "grid",
        "pipe",
        "pressure",
        "turbidity",
        "flow",
        "municipal",
        "νερ",
        "ύδρευ",
        "voda",
        "vodovod",
        "apă",
        "apa",
    },
    "energy": {
        "energy",
        "solar",
        "power",
        "electricity",
        "kwh",
        "voltage",
        "grid",
        "ενέργ",
        "energ",
    },
}

_REGION_ALIASES: dict[str, set[str]] = {
    "gr": {"greece", "greek", "thessaly", "athens", "thessaloniki", "ελλάδα", "θεσσαλ"},
    "si": {"slovenia", "slovenian", "ljubljana", "maribor", "slovenija"},
    "ro": {"romania", "romanian", "cluj", "napoca", "bucharest", "românia"},
}

_COMPARE_KEYWORDS = (
    "compare",
    "comparison",
    "versus",
    " vs ",
    "vs.",
    "across",
    "side by side",
    "side-by-side",
    "difference",
    "all pilots",
    "all datasets",
    "σύγκρι",
    "συνέκρινε",
    "μεταξύ",
    "primerj",
    "vse pilote",
    "compar",
    "între",
    "toți piloții",
)

_QUALITY_KEYWORDS = (
    "quality",
    "health",
    "missing",
    "outlier",
    "outliers",
    "stale",
    "anomaly",
    "anomalies",
    "check",
    "audit",
    "issue",
    "issues",
    "error",
    "reliable",
    "reliability",
    "ποιότητ",
    "έλεγχ",
    "υγεία",
    "ανωμαλ",
    "kakovost",
    "preveri",
    "manjkajoč",
    "calitat",
    "verific",
    "anomal",
)

_LIST_KEYWORDS = (
    "list",
    "available",
    "catalog",
    "catalogue",
    "what datasets",
    "which datasets",
    "show datasets",
    "which pilots",
    "what pilots",
    "show pilots",
    "registered",
    "λίστα",
    "διαθέσιμ",
    "ποια σύνολα",
    "seznam",
    "na voljo",
    "kateri",
    "listă",
    "disponibil",
    "ce seturi",
)

_TEXTS: dict[str, dict[str, str]] = {
    "en": {
        "no_datasets": "No DS2 datasets are currently registered in datasets.json.",
        "catalog_title": "Active DS2 Pilot Catalog ({count} registered)",
        "dataset_overview": "{name} ({region})",
        "quality_title": "Data Health & Quality Audit — {name}",
        "comparison_title": "Cross-Pilot Comparison ({count} datasets)",
        "records_line": "Records analyzed: {records} | Source mode: {mode} | Data quality: {score}/100 ({status})",
        "metrics_heading": "Key Telemetry Metrics",
        "flags_heading": "Detected Data Flags",
        "no_flags": "No missing values, stale timestamps, or statistical outliers detected.",
        "status_healthy": "Healthy",
        "status_warning": "Needs attention",
        "status_critical": "Critical",
        "action_heading": "Takeaway",
        "action_field_healthy": "Telemetry looks stable and current. Continue normal field operations and routine checks.",
        "action_field_warn": "Verify affected sensors on site before making automated irrigation, valve, or dispatch adjustments.",
        "action_city_healthy": "Data feeds are operating within expected SLAs with reliable coverage for municipal reporting.",
        "action_city_warn": "Prioritize maintenance tickets on flagged stations and review compliance buffers before executive reporting.",
        "action_analyst_healthy": "All numeric distributions fall within expected variance bounds; dataset is ready for downstream modeling.",
        "action_analyst_warn": "Apply imputation or outlier filtering on flagged columns prior to cross-pilot trend aggregation.",
        "shared_metrics_heading": "Shared Numeric Metrics",
        "no_shared_metrics": "These pilots monitor domain-specific metrics with no exact column overlap; side-by-side health and volume are summarized above.",
        "error_prefix": "Unable to complete request: {error}",
    },
    "el": {
        "no_datasets": "Δεν υπάρχουν καταχωρημένα σύνολα δεδομένων DS2 στο datasets.json.",
        "catalog_title": "Ενεργός Κατάλογος Πιλοτικών DS2 ({count} καταχωρημένα)",
        "dataset_overview": "{name} ({region})",
        "quality_title": "Έλεγχος Ποιότητας & Υγείας Δεδομένων — {name}",
        "comparison_title": "Δια-Πιλοτική Σύγκριση ({count} σύνολα δεδομένων)",
        "records_line": "Εγγραφές: {records} | Λειτουργία πηγής: {mode} | Ποιότητα δεδομένων: {score}/100 ({status})",
        "metrics_heading": "Βασικές Μετρήσεις Τηλεμετρίας",
        "flags_heading": "Εντοπισμένες Ειδοποιήσεις Δεδομένων",
        "no_flags": "Δεν εντοπίστηκαν ελλιπείς τιμές, παρωχημένες χρονοσφραγίδες ή στατιστικές αποκλίσεις.",
        "status_healthy": "Υγιής",
        "status_warning": "Χρειάζεται προσοχή",
        "status_critical": "Κρίσιμη",
        "action_heading": "Σύσταση",
        "action_field_healthy": "Οι μετρήσεις είναι σταθερές και ενημερωμένες. Συνεχίστε κανονικά τις εργασίες πεδίου.",
        "action_field_warn": "Ελέγξτε τους αισθητήρες που εμφανίζουν ειδοποιήσεις πριν προχωρήσετε σε αυτόματες ρυθμίσεις πεδίου.",
        "action_city_healthy": "Οι ροές δεδομένων λειτουργούν εντός των αναμενόμενων ορίων με αξιόπιστη κάλυψη για δημοτικές αναφορές.",
        "action_city_warn": "Δώστε προτεραιότητα στη συντήρηση των επισημασμένων σταθμών πριν από τη λήψη επιχειρησιακών αποφάσεων.",
        "action_analyst_healthy": "Οι αριθμητικές κατανομές βρίσκονται εντός κανονικών ορίων· το σύνολο είναι έτοιμο για ανάλυση.",
        "action_analyst_warn": "Εφαρμόστε καθαρισμό ή φιλτράρισμα ακραίων τιμών στις επισημασμένες στήλες πριν από τη σύγκριση.",
        "shared_metrics_heading": "Κοινές Αριθμητικές Μετρήσεις",
        "no_shared_metrics": "Οι πιλότοι παρακολουθούν εξειδικευμένες μετρήσεις ανά τομέα χωρίς κοινά ονόματα στηλών· η σύγκριση υγείας και όγκου φαίνεται παραπάνω.",
        "error_prefix": "Δεν ήταν δυνατή η ολοκλήρωση του αιτήματος: {error}",
    },
    "sl": {
        "no_datasets": "V datoteki datasets.json trenutno ni registriranih naborov podatkov DS2.",
        "catalog_title": "Aktivni katalog pilotov DS2 ({count} registriranih)",
        "dataset_overview": "{name} ({region})",
        "quality_title": "Pregled kakovosti in zdravja podatkov — {name}",
        "comparison_title": "Primerjava med piloti ({count} naborov podatkov)",
        "records_line": "Analizirani zapisi: {records} | Način vira: {mode} | Kakovost podatkov: {score}/100 ({status})",
        "metrics_heading": "Ključne telemetrijske meritve",
        "flags_heading": "Zaznana opozorila kakovosti",
        "no_flags": "Ni zaznanih manjkajočih vrednosti, zastarelih časovnih žigov ali statističnih osamelcev.",
        "status_healthy": "Zdravo",
        "status_warning": "Potrebuje pozornost",
        "status_critical": "Kritično",
        "action_heading": "Priporočilo",
        "action_field_healthy": "Telemetrija je stabilna in ažurna. Nadaljujte z običajnim delom na terenu.",
        "action_field_warn": "Pred samodejnimi prilagoditvami na terenu preverite označene senzorje na lokaciji.",
        "action_city_healthy": "Podatkovni tokovi delujejo zanesljivo in znotraj pričakovanih občinskih okvirov.",
        "action_city_warn": "Prednostno načrtujte vzdrževanje označenih postaj pred pripravo občinskih poročil.",
        "action_analyst_healthy": "Vse numerične porazdelitve so znotraj pričakovanih meja; podatki so pripravljeni za analizo.",
        "action_analyst_warn": "Pred združevanjem kazalnikov uporabite čiščenje manjkajočih vrednosti in osamelcev v označenih stolpcih.",
        "shared_metrics_heading": "Skupne numerične meritve",
        "no_shared_metrics": "Piloti spremljajo področno specifične meritve brez neposrednega prekrivanja stolpcev; zgoraj sta povzeta obseg in zdravje podatkov.",
        "error_prefix": "Zahteve ni bilo mogoče dokončati: {error}",
    },
    "ro": {
        "no_datasets": "Nu există seturi de date DS2 înregistrate momentan în datasets.json.",
        "catalog_title": "Catalogul activ de piloți DS2 ({count} înregistrate)",
        "dataset_overview": "{name} ({region})",
        "quality_title": "Audit de calitate și stare a datelor — {name}",
        "comparison_title": "Comparație între piloți ({count} seturi de date)",
        "records_line": "Înregistrări analizate: {records} | Mod sursă: {mode} | Calitatea datelor: {score}/100 ({status})",
        "metrics_heading": "Indicatori cheie de telemetrie",
        "flags_heading": "Alerte de calitate detectate",
        "no_flags": "Nu au fost detectate valori lipsă, marcaje temporale învechite sau valori aberante.",
        "status_healthy": "Sănătos",
        "status_warning": "Necesită atenție",
        "status_critical": "Critic",
        "action_heading": "Recomandare",
        "action_field_healthy": "Telemetria este stabilă și actualizată. Continuați operațiunile normale în teren.",
        "action_field_warn": "Verificați senzorii semnalați la fața locului înainte de a face ajustări automate.",
        "action_city_healthy": "Fluxurile de date funcționează în parametri normali, cu acoperire fiabilă pentru raportarea municipală.",
        "action_city_warn": "Prioritizați mentenanța pentru stațiile semnalate înainte de raportarea operațională.",
        "action_analyst_healthy": "Toate distribuțiile numerice sunt în limitele așteptate; setul de date este pregătit pentru modelare.",
        "action_analyst_warn": "Aplicați filtrarea valorilor aberante sau imputarea pe coloanele semnalate înainte de agregare.",
        "shared_metrics_heading": "Metrici numerice comune",
        "no_shared_metrics": "Acești piloți monitorizează metrici specifice fiecărui domeniu fără suprapunere exactă de coloane; volumul și starea datelor sunt comparate mai sus.",
        "error_prefix": "Solicitarea nu a putut fi finalizată: {error}",
    },
}


def _normalize_language(language: str | None) -> str:
    """Clamp language input to one of the supported ISO codes."""
    if not language:
        return "en"
    code = language.strip().lower()
    return code if code in SUPPORTED_LANGUAGES else "en"


def _normalize_persona(persona: str | None) -> str:
    """Clamp persona input to one of the supported EcoPulse personas."""
    if not persona:
        return "field_operator"
    role = persona.strip().lower()
    return role if role in SUPPORTED_PERSONAS else "field_operator"


def _pretty_column_name(column: str) -> str:
    """Convert nested dotted/snake_case field paths into readable labels."""
    leaf = column.split(".")[-1]
    return leaf.replace("_", " ").strip()


def _format_num(value: Any) -> str:
    """Format numeric stats compactly without trailing noise."""
    if value is None:
        return "n/a"
    if isinstance(value, bool):
        return str(value)
    if isinstance(value, (int, float)):
        if isinstance(value, float) and value.is_integer():
            return str(int(value))
        if isinstance(value, float):
            return f"{value:.2f}".rstrip("0").rstrip(".")
        return str(value)
    return str(value)


def _localize_status(status: str | None, t: dict[str, str]) -> str:
    """Translate quality status codes into localized display text."""
    normalized = (status or "healthy").strip().lower()
    if normalized == "critical":
        return t["status_critical"]
    if normalized == "warning":
        return t["status_warning"]
    return t["status_healthy"]


class EcoPulseOrchestrator:
    """Coordinates Gemini function-calling and deterministic local tool routing."""

    def _build_system_instruction(self, language: str, persona: str) -> str:
        """Build a dynamic system instruction from live datasets.json, persona, and language."""
        datasets = load_datasets()
        lang_meta = _LANGUAGE_METADATA.get(language, _LANGUAGE_METADATA["en"])
        persona_guide = _PERSONA_INSTRUCTIONS.get(
            persona, _PERSONA_INSTRUCTIONS["field_operator"]
        )

        if datasets:
            catalog_lines = "\n".join(
                f"- id=`{ds.get('id')}` | name={ds.get('name')} | region={ds.get('region')} | "
                f"domain={ds.get('domain')} | agreement={ds.get('agreement_id')} | "
                f"description={ds.get('description')}"
                for ds in datasets
            )
        else:
            catalog_lines = "- (No datasets currently registered)"

        return (
            "You are DS2 EcoPulse, an intelligent insights assistant over the DS2 Inter-Data Space "
            "Technology (IDT) ecosystem. Zero dataset schemas are hardcoded—you must always inspect "
            "live or mock telemetry using your tools before reporting numbers or health metrics.\n\n"
            f"ACTIVE DATASET REGISTRY ({len(datasets)} datasets):\n{catalog_lines}\n\n"
            f"{persona_guide}\n\n"
            f"LANGUAGE REQUIREMENT:\n"
            f"Respond ENTIRELY in {lang_meta['name']} ({lang_meta['native']}, code '{language}'). "
            "Translate headings, observations, and recommendations naturally into that language.\n\n"
            "RULES:\n"
            "1. Always invoke the appropriate tool (`list_available_datasets`, `fetch_dataset`, "
            "`check_data_quality`, or `compare_datasets`) before stating any dataset metrics.\n"
            "2. Never invent telemetry values, timestamps, or dataset IDs not returned by tools.\n"
            "3. Keep your reply concise, structured with clear bullet points, and directly useful."
        )

    async def run_chat(
        self,
        message: str,
        language: str = "en",
        persona: str = "field_operator",
        history: list[dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        """Run a user prompt through Gemini (when configured) or the deterministic local router."""
        lang = _normalize_language(language)
        role = _normalize_persona(persona)
        tool_trace: list[dict[str, Any]] = []

        if settings.is_llm_configured():
            try:
                reply = await self._run_gemini(
                    message=message,
                    language=lang,
                    persona=role,
                    history=history or [],
                    tool_trace=tool_trace,
                )
                if reply:
                    return {
                        "reply": reply,
                        "language": lang,
                        "persona": role,
                        "mode": "gemini",
                        "tool_trace": tool_trace,
                    }
            except Exception as exc:
                logger.warning(
                    "Gemini execution failed (%s); falling back to mock_agent.", exc
                )
                tool_trace.clear()

        reply = await self._run_mock_agent(
            message=message,
            language=lang,
            persona=role,
            tool_trace=tool_trace,
        )
        return {
            "reply": reply,
            "language": lang,
            "persona": role,
            "mode": "mock_agent",
            "tool_trace": tool_trace,
        }

    async def _run_gemini(
        self,
        message: str,
        language: str,
        persona: str,
        history: list[dict[str, Any]],
        tool_trace: list[dict[str, Any]],
    ) -> str:
        """Execute a multi-round Gemini generate_content loop with dynamic tool execution."""
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        system_instruction = self._build_system_instruction(language, persona)
        tools = build_gemini_tools()

        contents: list[Any] = []
        for turn in history[-10:]:
            if not isinstance(turn, dict):
                continue
            text = str(turn.get("content", "")).strip()
            if not text:
                continue
            raw_role = str(turn.get("role", "user")).strip().lower()
            gemini_role = "model" if raw_role in {"assistant", "model"} else "user"
            contents.append(
                types.Content(
                    role=gemini_role,
                    parts=[types.Part.from_text(text=text)],
                )
            )

        contents.append(
            types.Content(
                role="user",
                parts=[types.Part.from_text(text=message)],
            )
        )

        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            tools=tools,
        )

        for _ in range(5):
            response = await asyncio.to_thread(
                client.models.generate_content,
                model=settings.GEMINI_MODEL,
                contents=contents,
                config=config,
            )

            function_calls = getattr(response, "function_calls", None) or []
            if not function_calls:
                text = (getattr(response, "text", None) or "").strip()
                if text:
                    return text
                break

            candidates = getattr(response, "candidates", None) or []
            if candidates and getattr(candidates[0], "content", None) is not None:
                contents.append(candidates[0].content)

            response_parts: list[Any] = []
            for call in function_calls:
                fn_name = str(getattr(call, "name", ""))
                fn_args = dict(getattr(call, "args", None) or {})
                result = await execute_tool(fn_name, fn_args, tool_trace)
                response_parts.append(
                    types.Part.from_function_response(
                        name=fn_name,
                        response={"result": result},
                    )
                )

            contents.append(types.Content(role="user", parts=response_parts))

        raise RuntimeError("Gemini did not produce a final text response within 5 rounds.")

    def _match_datasets(
        self, message: str, datasets: list[dict[str, Any]]
    ) -> list[str]:
        """Match registered datasets dynamically against user message tokens."""
        lower = message.lower()
        tokens = set(re.findall(r"[a-z0-9\.\u0370-\u03ff\u0100-\u024f]+", lower))
        stop_words = {
            "example",
            "pilot",
            "placeholder",
            "demo",
            "network",
            "sensors",
            "sensor",
            "telemetry",
            "data",
            "dataset",
            "quality",
            "smart",
            "monitoring",
            "system",
            "station",
            "stations",
        }

        scored: list[tuple[int, str]] = []
        for ds in datasets:
            ds_id = str(ds.get("id", ""))
            if not ds_id:
                continue

            score = 0
            id_lower = ds_id.lower()
            if id_lower in lower or id_lower.replace("_", " ") in lower or id_lower.replace("_", "-") in lower:
                score += 12

            name_tokens = {
                tok
                for tok in re.findall(r"[a-z0-9]+", str(ds.get("name", "")).lower())
                if len(tok) > 2 and tok not in stop_words
            }
            score += 3 * len(tokens & name_tokens)

            region_str = str(ds.get("region", "")).lower()
            region_tokens = {
                tok
                for tok in re.findall(r"[a-z0-9]+", region_str)
                if len(tok) > 1 and tok != "placeholder"
            }
            for r_tok in region_tokens:
                if r_tok in tokens or (len(r_tok) > 3 and r_tok in lower):
                    score += 4
                for alias in _REGION_ALIASES.get(r_tok, ()):
                    if alias in lower:
                        score += 4

            domain = str(ds.get("domain", "")).lower().strip()
            if domain:
                if domain in tokens or domain in lower:
                    score += 4
                for kw in _DOMAIN_KEYWORDS.get(domain, ()):
                    if kw in lower:
                        score += 3

            if score > 0:
                scored.append((score, ds_id))

        scored.sort(key=lambda item: item[0], reverse=True)
        return [ds_id for _, ds_id in scored]

    async def _run_mock_agent(
        self,
        message: str,
        language: str,
        persona: str,
        tool_trace: list[dict[str, Any]],
    ) -> str:
        """Deterministic intent router using real connector tools and localized formatting."""
        t = _TEXTS[language]
        datasets = load_datasets()
        if not datasets:
            await list_available_datasets(tool_trace)
            return t["no_datasets"]

        lower = f" {message.lower()} "
        matched_ids = self._match_datasets(message, datasets)
        all_ids = [str(ds["id"]) for ds in datasets if ds.get("id")]

        wants_compare_kw = any(kw in lower for kw in _COMPARE_KEYWORDS)
        wants_quality = any(kw in lower for kw in _QUALITY_KEYWORDS)
        wants_list = any(kw in lower for kw in _LIST_KEYWORDS)
        wants_compare = wants_compare_kw or (len(matched_ids) >= 2 and not wants_quality)

        if wants_compare and len(all_ids) >= 2:
            if len(matched_ids) >= 2:
                target_ids = matched_ids
            elif any(phrase in lower for phrase in ("all", "across", "vse", "toți", "όλα")):
                target_ids = all_ids
            else:
                target_ids = all_ids[:2]
            result = await compare_datasets(target_ids, tool_trace)
            return self._format_comparison_reply(result, language, persona)

        if wants_quality:
            target_id = matched_ids[0] if matched_ids else all_ids[0]
            result = await check_data_quality(target_id, tool_trace)
            return self._format_quality_reply(result, language, persona)

        if wants_list and not matched_ids:
            result = await list_available_datasets(tool_trace)
            return self._format_catalog_reply(result, language)

        if matched_ids:
            result = await fetch_dataset(matched_ids[0], tool_trace)
            return self._format_fetch_reply(result, language, persona)

        # General overview query: expose registry and inspect the first active pilot.
        await list_available_datasets(tool_trace)
        result = await fetch_dataset(all_ids[0], tool_trace)
        return self._format_fetch_reply(result, language, persona)

    def _persona_action_line(
        self, persona: str, quality_status: str, t: dict[str, str]
    ) -> str:
        """Pick a persona-tailored takeaway based on dataset health."""
        is_clean = (quality_status or "good").strip().lower() in {"good", "healthy"}
        if persona == "analyst":
            return t["action_analyst_healthy"] if is_clean else t["action_analyst_warn"]
        if persona == "city_officer":
            return t["action_city_healthy"] if is_clean else t["action_city_warn"]
        return t["action_field_healthy"] if is_clean else t["action_field_warn"]

    def _format_catalog_reply(self, result: dict[str, Any], language: str) -> str:
        """Format list_available_datasets output into a localized response."""
        t = _TEXTS[language]
        datasets = result.get("datasets", [])
        lines = [f"**{t['catalog_title'].format(count=len(datasets))}**", ""]
        for ds in datasets:
            lines.append(
                f"- **{ds.get('name')}** (`{ds.get('id')}`) — "
                f"{ds.get('region')} · {ds.get('domain')}"
            )
            if ds.get("description"):
                lines.append(f"  {ds['description']}")
        return "\n".join(lines)

    def _format_fetch_reply(
        self, result: dict[str, Any], language: str, persona: str
    ) -> str:
        """Format fetch_dataset output into a localized, persona-adapted insight."""
        t = _TEXTS[language]
        if result.get("status") != "ok":
            return t["error_prefix"].format(error=result.get("error", "Unknown error"))

        quality = result.get("quality") or {}
        score = quality.get("score", 0)
        q_status = quality.get("status", "healthy")
        flags = quality.get("flags") or []
        numeric_stats = result.get("numeric_stats") or {}

        lines = [
            f"**{t['dataset_overview'].format(name=result.get('dataset_name'), region=result.get('region', ''))}**",
            t["records_line"].format(
                records=result.get("record_count", 0),
                mode=result.get("source_mode", "mock"),
                score=_format_num(score),
                status=_localize_status(q_status, t),
            ),
            "",
        ]

        if numeric_stats:
            lines.append(f"**{t['metrics_heading']}:**")
            for col, stats in list(numeric_stats.items())[:5]:
                label = col if persona == "analyst" else _pretty_column_name(col)
                if persona == "analyst":
                    lines.append(
                        f"- `{label}`: mean={_format_num(stats.get('mean'))}, "
                        f"median={_format_num(stats.get('median'))}, "
                        f"min={_format_num(stats.get('min'))}, "
                        f"max={_format_num(stats.get('max'))}, "
                        f"std={_format_num(stats.get('std'))}"
                    )
                else:
                    lines.append(
                        f"- **{label}**: avg {_format_num(stats.get('mean'))} "
                        f"(range {_format_num(stats.get('min'))} – {_format_num(stats.get('max'))})"
                    )
            lines.append("")

        lines.append(f"**{t['flags_heading']}:**")
        if flags:
            for flag in flags:
                lines.append(f"- {flag}")
        else:
            lines.append(f"- {t['no_flags']}")

        lines.extend(
            [
                "",
                f"**{t['action_heading']}:** {self._persona_action_line(persona, q_status, t)}",
            ]
        )
        return "\n".join(lines)

    def _format_quality_reply(
        self, result: dict[str, Any], language: str, persona: str
    ) -> str:
        """Format check_data_quality output into a localized, persona-adapted audit."""
        t = _TEXTS[language]
        if result.get("status") != "ok":
            return t["error_prefix"].format(error=result.get("error", "Unknown error"))

        quality = result.get("quality") or {}
        score = quality.get("score", 0)
        q_status = quality.get("status", "healthy")
        flags = quality.get("flags") or []

        lines = [
            f"**{t['quality_title'].format(name=result.get('dataset_name'))}**",
            t["records_line"].format(
                records=result.get("record_count", 0),
                mode=result.get("source_mode", "mock"),
                score=_format_num(score),
                status=_localize_status(q_status, t),
            ),
            (
                f"- Missing: {quality.get('missing_count', 0)} | "
                f"Stale: {quality.get('stale_count', 0)} | "
                f"Outliers: {quality.get('outlier_count', 0)}"
            ),
            "",
            f"**{t['flags_heading']}:**",
        ]
        if flags:
            for flag in flags:
                lines.append(f"- {flag}")
        else:
            lines.append(f"- {t['no_flags']}")

        lines.extend(
            [
                "",
                f"**{t['action_heading']}:** {self._persona_action_line(persona, q_status, t)}",
            ]
        )
        return "\n".join(lines)

    def _format_comparison_reply(
        self, result: dict[str, Any], language: str, persona: str
    ) -> str:
        """Format compare_datasets output into a localized cross-pilot summary."""
        t = _TEXTS[language]
        if result.get("status") != "ok":
            return t["error_prefix"].format(error=result.get("error", "Unknown error"))

        datasets = result.get("datasets", [])
        agg_quality = result.get("quality") or {}
        comparison = result.get("comparison") or {}

        lines = [
            f"**{t['comparison_title'].format(count=len(datasets))}**",
            "",
        ]
        for ds in datasets:
            q = ds.get("quality") or {}
            stats = ds.get("numeric_stats") or {}
            first_metric = ""
            if stats:
                col, col_stats = next(iter(stats.items()))
                label = col if persona == "analyst" else _pretty_column_name(col)
                first_metric = f" · {label} avg {_format_num(col_stats.get('mean'))}"

            lines.append(
                f"- **{ds.get('dataset_name')}** ({ds.get('region')}, {ds.get('domain')}): "
                f"{ds.get('record_count', 0)} records, "
                f"quality {_format_num(q.get('score', 0))}/100 ({_localize_status(q.get('status'), t)})"
                f"{first_metric}"
            )

        shared_metrics = (
            comparison.get("shared_numeric_metrics")
            or comparison.get("shared_metrics")
            or comparison.get("common_metrics")
            or {}
        )
        lines.append("")
        lines.append(f"**{t['shared_metrics_heading']}:**")
        if isinstance(shared_metrics, dict) and shared_metrics:
            for metric, details in list(shared_metrics.items())[:4]:
                label = metric if persona == "analyst" else _pretty_column_name(metric)
                if isinstance(details, dict):
                    per_ds_parts = [
                        f"{ds_id}: avg {_format_num(vals.get('mean'))} "
                        f"({_format_num(vals.get('min'))}–{_format_num(vals.get('max'))})"
                        for ds_id, vals in details.items()
                        if isinstance(vals, dict)
                    ]
                    formatted = "; ".join(per_ds_parts) if per_ds_parts else str(details)
                    lines.append(f"- **{label}**: {formatted}")
                else:
                    lines.append(f"- **{label}**: {details}")
        elif isinstance(shared_metrics, list) and shared_metrics:
            for item in shared_metrics[:4]:
                lines.append(f"- {item}")
        else:
            lines.append(f"- {t['no_shared_metrics']}")

        lines.extend(
            [
                "",
                f"**{t['action_heading']}:** "
                f"{self._persona_action_line(persona, agg_quality.get('status', 'healthy'), t)}",
            ]
        )
        return "\n".join(lines)
