/* Ce qui est propre à HablaStar : rubriques et composition du concours blanc. */
window.JEU = {
  "id": "hablastar",
  "nom": "HablaStar",
  "rubriques": [
    {
      "id": "comprehension",
      "nom": "Compréhension",
      "aide": "Lire un petit texte"
    },
    {
      "id": "lexique",
      "nom": "Lexique",
      "aide": "Le vocabulaire par thème"
    },
    {
      "id": "grammaire",
      "nom": "Grammaire",
      "aide": "Articles, accords, tournures"
    },
    {
      "id": "conjugaison",
      "nom": "Conjugaison",
      "aide": "Le présent"
    },
    {
      "id": "culture",
      "nom": "Culture",
      "aide": "Espagne et Amérique latine"
    }
  ],
  "concours": {
    "nom": "El Campeonato",
    "minutes": 50,
    "parts": [
      {
        "nom": "Compréhension",
        "rubriques": [
          "comprehension"
        ],
        "n": 4,
        "pts": 4
      },
      {
        "nom": "Lexique",
        "rubriques": [
          "lexique"
        ],
        "n": 12,
        "pts": 4
      },
      {
        "nom": "Grammaire et conjugaison",
        "rubriques": [
          "grammaire",
          "conjugaison"
        ],
        "n": 14,
        "pts": 7
      },
      {
        "nom": "Culture",
        "rubriques": [
          "culture"
        ],
        "n": 10,
        "pts": 9
      }
    ],
    "dates": [
      {
        "q": "¿En qué año llegó Cristóbal Colón a América?",
        "an": 1492
      },
      {
        "q": "¿En qué año empezó la independencia de México?",
        "an": 1810
      },
      {
        "q": "¿En qué año pintó Picasso el Guernica?",
        "an": 1937
      },
      {
        "q": "¿En qué año fueron los Juegos Olímpicos de Barcelona?",
        "an": 1992
      },
      {
        "q": "¿En qué año llegó al trono Felipe VI?",
        "an": 2014
      }
    ]
  }
};
