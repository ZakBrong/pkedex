# PokéDex Clã — montador de times para PokeTibia

Pokédex completa (todas as 1025 espécies oficiais, Gerações 1–9, + Megas, formas regionais e outras formas — **nenhum fakemon**) com sprites, tabela de tipos e um montador de times por **clã**.

## Como usar (programa para PC)

1. Baixe `PokeDex-Cla-Windows.zip` e extraia.
2. Abra a pasta e dê duplo clique em **`PokeDex Cla.exe`**.

Não precisa instalar nada nem de internet — os 1351 sprites estão dentro do programa. (Só o modo *Shiny* busca imagens online.)
Times são compartilhados por **código** (botão *Copiar código* → cole no Discord/WhatsApp; o outro jogador usa *Importar código*).

### Gerar o programa a partir do código

```bash
npm install
npm start            # abre o programa
npm run build:win    # gera dist/PokeDex Cla-win32-x64/PokeDex Cla.exe
npm run build:linux  # versão Linux
```

## Abas

- **Pokédex** — busca por nome/número, filtro por tipo (1º e 2º), geração, clã, formas (megas/regionais), só evolução final, ordenação por status. Clicando no Pokémon: status base, habilidades, **fraquezas (4x/2x), neutros, resistências (½x/¼x), imunidades**, contra quem os golpes dele são **super efetivos / pouco efetivos**, e o desempenho dele **contra cada clã**.
- **Montar Time** — escolha o clã, monte 6 Pokémon. O app mostra:
  - análise defensiva (quantos membros são fracos/resistentes a cada tipo, com alerta de fraqueza compartilhada);
  - cobertura ofensiva dos golpes STAB contra os 18 tipos;
  - **o time contra cada clã inimigo** (vantagem/desvantagem para guerra de clã);
  - sugestões automáticas de Pokémon do clã que tapam os buracos do time;
  - salvar times e **copiar link** para mandar aos membros do clã.
- **Tabela de Tipos** — tabela 18×18 e calculadora para qualquer combinação de tipos.
- **Clãs & Config** — clãs editáveis (cada servidor PokeTibia tem os seus) e opção *"servidor sem imunidade"* (imune vira 0,5x).

### Clãs padrão (base PokeXGames)

| Clã | Tipos |
|---|---|
| Volcanic | Fire |
| Seavell | Water, Ice |
| Orebound | Rock, Ground |
| Wingeon | Flying, Dragon |
| Malefic | Dark, Ghost, Poison |
| Gardestrike | Fighting, Normal |
| Psycraft | Psychic, Fairy |
| Naturia | Grass, Bug |
| Raibolt | Electric |
| Ironhard | Steel |

Confira com o seu servidor e ajuste na aba *Clãs & Config* se for diferente.

## Atualizar os dados

Os dados vêm dos CSVs oficiais do [PokeAPI](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv):

```bash
python3 tools/build_data.py <pasta-com-os-csvs>
```

Pokémon © Nintendo / Game Freak / The Pokémon Company. Projeto de fã, sem fins lucrativos.
