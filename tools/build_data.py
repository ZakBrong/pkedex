#!/usr/bin/env python3
"""Gera data/pokemon.json a partir dos CSVs oficiais do PokeAPI.

Uso: python3 tools/build_data.py <pasta_com_csvs>
Os CSVs vêm de https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv
Apenas Pokémon oficiais (nada de fakemon).
"""
import csv, json, sys, os

src = sys.argv[1]
EN = "9"

def rows(name):
    with open(os.path.join(src, name + ".csv"), encoding="utf-8") as f:
        return list(csv.DictReader(f))

types = {r["id"]: r["identifier"] for r in rows("types")}
species = {r["id"]: r for r in rows("pokemon_species")}
species_name = {r["pokemon_species_id"]: r["name"] for r in rows("pokemon_species_names") if r["local_language_id"] == EN}
ability_name = {r["ability_id"]: r["name"] for r in rows("ability_names") if r["local_language_id"] == EN}
form_name = {r["pokemon_form_id"]: (r["form_name"], r["pokemon_name"]) for r in rows("pokemon_form_names") if r["local_language_id"] == EN}

default_form = {}
for r in rows("pokemon_forms"):
    if r["is_default"] == "1":
        default_form[r["pokemon_id"]] = r

ptypes, pstats, pabil = {}, {}, {}
for r in rows("pokemon_types"):
    ptypes.setdefault(r["pokemon_id"], []).append((int(r["slot"]), types[r["type_id"]]))
STAT = {"1": "hp", "2": "atk", "3": "def", "4": "spa", "5": "spd", "6": "spe"}
for r in rows("pokemon_stats"):
    if r["stat_id"] in STAT:
        pstats.setdefault(r["pokemon_id"], {})[STAT[r["stat_id"]]] = int(r["base_stat"])
for r in rows("pokemon_abilities"):
    pabil.setdefault(r["pokemon_id"], []).append((int(r["slot"]), ability_name.get(r["ability_id"], ""), r["is_hidden"] == "1"))

has_child = {r["evolves_from_species_id"] for r in species.values() if r["evolves_from_species_id"]}
out = []
for r in rows("pokemon"):
    pid, sid, ident = r["id"], r["species_id"], r["identifier"]
    sp = species[sid]
    f = default_form.get(pid, {})
    fn = form_name.get(f.get("id", ""), ("", ""))
    name = fn[1] or species_name.get(sid, ident)
    if fn[0] and not fn[1] and r["is_default"] != "1":
        name = f"{species_name.get(sid, ident)} ({fn[0]})"
    tags = []
    if r["is_default"] != "1":
        tags.append("form")
    if f.get("is_mega") == "1" or "-mega" in ident or ident.endswith("-primal"):
        tags.append("mega")
    if "-gmax" in ident:
        tags.append("gmax")
    if "-totem" in ident:
        tags.append("totem")
    for reg in ("alola", "galar", "hisui", "paldea"):
        if f"-{reg}" in ident:
            tags.append("regional")
    if sp["is_legendary"] == "1":
        tags.append("legendary")
    if sp["is_mythical"] == "1":
        tags.append("mythical")
    if sid not in has_child:
        tags.append("final")
    if sp["is_baby"] == "1":
        tags.append("baby")
    out.append({
        "id": int(pid),
        "dex": int(sid),
        "key": ident,
        "name": name,
        "gen": int(sp["generation_id"]),
        "types": [t for _, t in sorted(ptypes.get(pid, []))],
        "stats": pstats.get(pid, {}),
        "abilities": [(a + (" (H)" if h else "")) for _, a, h in sorted(pabil.get(pid, []))],
        "tags": tags,
        "evo": int(sp["evolution_chain_id"] or 0),
    })

out.sort(key=lambda p: (p["dex"], p["id"]))
# Gerado como .js (e não .json) para o app abrir direto com duplo clique, sem servidor.
with open(os.path.join(os.path.dirname(__file__), "..", "data", "pokemon.js"), "w", encoding="utf-8") as f:
    f.write("window.POKEMON=")
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")
print(len(out), "pokemon,", len({p["dex"] for p in out}), "espécies")
