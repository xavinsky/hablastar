# HablaStar

En ligne : <https://tekio.org/hablastar/>

Jeu de révision : espagnol de 5e (niveau A1), pour préparer le concours El Campeonato. Même principe qu'OrthoStar (rubriques,
niveaux, facteur de risque et étoiles, challenge total, profils partagés avec EduStar), avec un concours blanc.
Cours associé : `../prepa-espagnol/`.

## Fichiers

- `jeux.js` : le moteur, identique dans AtlasStar et HablaStar (toute correction se reporte dans les deux).
- `config.js` : rubriques et composition du concours blanc.
- Les fichiers `donnees/gen-*.tsv` sont générés : modifier les listes de `outils/generer.py`, puis le relancer.
- `donnees/` : les questions, en fichiers `.tsv` modifiables dans un tableur.
- `questions-data.js` : généré, chargé par le jeu.
- `player-ui.js` : copie de celui d'EduStar.

## En local

```
python3 -I outils/questions_vers_js.py
```

puis ouvrir `index.html`. Les liens vers EduStar et les cours supposent les dossiers côte à côte.

## Licence

MIT, voir `LICENCE`.
