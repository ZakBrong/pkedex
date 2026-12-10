// Tabela de tipos oficial (Geração 6 em diante, com Fairy).
// CHART[atacante][defensor] = multiplicador. Tudo que não está listado é 1x (neutro).
window.TYPES = [
  "normal", "fire", "water", "electric", "grass", "ice", "fighting", "poison", "ground",
  "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy",
];

window.TYPE_PT = {
  normal: "Normal", fire: "Fogo", water: "Água", electric: "Elétrico", grass: "Planta",
  ice: "Gelo", fighting: "Lutador", poison: "Venenoso", ground: "Terrestre", flying: "Voador",
  psychic: "Psíquico", bug: "Inseto", rock: "Pedra", ghost: "Fantasma", dragon: "Dragão",
  dark: "Sombrio", steel: "Aço", fairy: "Fada",
};

window.TYPE_COLOR = {
  normal: "#9fa19f", fire: "#e62829", water: "#2980ef", electric: "#fac000", grass: "#3fa129",
  ice: "#3dcef3", fighting: "#ff8000", poison: "#9141cb", ground: "#915121", flying: "#81b9ef",
  psychic: "#ef4179", bug: "#91a119", rock: "#afa981", ghost: "#704170", dragon: "#5060e1",
  dark: "#624d4e", steel: "#60a1b8", fairy: "#ef70ef",
};

(function () {
  const S = 2, R = 0.5, I = 0;
  const raw = {
    normal: { rock: R, ghost: I, steel: R },
    fire: { fire: R, water: R, grass: S, ice: S, bug: S, rock: R, dragon: R, steel: S },
    water: { fire: S, water: R, grass: R, ground: S, rock: S, dragon: R },
    electric: { water: S, electric: R, grass: R, ground: I, flying: S, dragon: R },
    grass: { fire: R, water: S, grass: R, poison: R, ground: S, flying: R, bug: R, rock: S, dragon: R, steel: R },
    ice: { fire: R, water: R, grass: S, ice: R, ground: S, flying: S, dragon: S, steel: R },
    fighting: { normal: S, ice: S, poison: R, flying: R, psychic: R, bug: R, rock: S, ghost: I, dark: S, steel: S, fairy: R },
    poison: { grass: S, poison: R, ground: R, rock: R, ghost: R, steel: I, fairy: S },
    ground: { fire: S, electric: S, grass: R, poison: S, flying: I, bug: R, rock: S, steel: S },
    flying: { electric: R, grass: S, fighting: S, bug: S, rock: R, steel: R },
    psychic: { fighting: S, poison: S, psychic: R, dark: I, steel: R },
    bug: { fire: R, grass: S, fighting: R, poison: R, flying: R, psychic: S, ghost: R, dark: S, steel: R, fairy: R },
    rock: { fire: S, ice: S, fighting: R, ground: R, flying: S, bug: S, steel: R },
    ghost: { normal: I, psychic: S, ghost: S, dark: R },
    dragon: { dragon: S, steel: R, fairy: I },
    dark: { fighting: R, psychic: S, ghost: S, dark: R, fairy: R },
    steel: { fire: R, water: R, electric: R, ice: S, rock: S, steel: R, fairy: S },
    fairy: { fire: R, fighting: S, poison: R, dragon: S, dark: S, steel: R },
  };
  window.CHART = raw;
})();

// Configuração global (alterável na aba Clãs/Config).
// immunityAs: 0 = imunidade oficial (0x). Muitos servidores PokeTibia não têm imunidade
// e tratam como "pouco efetivo" (0.5x) — dá para trocar no app.
window.SETTINGS = Object.assign(
  { immunityAs: 0 },
  JSON.parse(localStorage.getItem("pkx.settings") || "{}")
);

window.eff = function (atk, def) {
  const v = window.CHART[atk][def];
  if (v === undefined) return 1;
  if (v === 0) return window.SETTINGS.immunityAs;
  return v;
};

// Multiplicador de um ataque do tipo `atk` contra um Pokémon com os tipos `defTypes`.
window.effMulti = function (atk, defTypes) {
  return defTypes.reduce((m, t) => m * window.eff(atk, t), 1);
};

// Clãs padrão (baseado em PokeXGames, o PokeTibia mais jogado). Editável no app,
// porque cada servidor PokeTibia tem os seus.
window.DEFAULT_CLANS = [
  { id: "volcanic", name: "Volcanic", types: ["fire"], color: "#e62829" },
  { id: "seavell", name: "Seavell", types: ["water", "ice"], color: "#2980ef" },
  { id: "orebound", name: "Orebound", types: ["rock", "ground"], color: "#915121" },
  { id: "wingeon", name: "Wingeon", types: ["flying", "dragon"], color: "#5060e1" },
  { id: "malefic", name: "Malefic", types: ["dark", "ghost", "poison"], color: "#704170" },
  { id: "gardestrike", name: "Gardestrike", types: ["fighting", "normal"], color: "#ff8000" },
  { id: "psycraft", name: "Psycraft", types: ["psychic", "fairy"], color: "#ef4179" },
  { id: "naturia", name: "Naturia", types: ["grass", "bug"], color: "#3fa129" },
  { id: "raibolt", name: "Raibolt", types: ["electric"], color: "#fac000" },
  { id: "ironhard", name: "Ironhard", types: ["steel"], color: "#60a1b8" },
];
