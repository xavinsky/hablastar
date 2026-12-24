"""Vérifie donnees/ et génère questions-data.js, chargé par le jeu.

donnees/chapitres.tsv : id, rubrique, cours (lien), fichier, actif.
Fichier de questions : niveau (1 à 3, difficulté estimée), question, bonne_reponse, pieges (trois, séparés par « / »), explication, actif
(oui ou non), texte (texte à lire avant la question, facultatif).

Dans le jeu, chaque rubrique a autant de questions à chaque niveau (à une près) : les questions sont rangées par
difficulté estimée puis coupées en trois tiers. Une question peut donc changer de niveau par rapport au .tsv.

Usage : python3 -I outils/questions_vers_js.py
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'donnees')


def table(name):
    lines = open(os.path.join(DATA, name), encoding='utf-8').read().split('\n')
    head = lines[0].split('\t')
    for n, line in enumerate(lines[1:], start=2):
        if line.strip():
            cells = line.split('\t')
            cells += [''] * (len(head) - len(cells))
            yield '%s ligne %d' % (name, n), dict(zip(head, cells))


def difficulty(x):
    """Ordre de difficulté : niveau estimé, puis les dates, puis la longueur de ce qu'il faut lire."""
    dated = x['q'].startswith(('En quelle année', 'Que se passe-t-il en'))
    return x['d'], dated, len(x['q']) + len(x['ok']) + sum(map(len, x['ko'])), x['q']


def balance(questions):
    for rubrique in {x['k'] for x in questions}:
        ranked = sorted((x for x in questions if x['k'] == rubrique), key=difficulty)
        for i, x in enumerate(ranked):
            x['d'] = 1 + i * 3 // len(ranked)


def main():
    out, errors, seen = [], [], set()
    for _, c in table('chapitres.tsv'):
        if c['actif'] != 'oui':
            continue
        for where, r in table(c['fichier']):
            if r['actif'] != 'oui':
                continue
            bad = [x.strip() for x in r['pieges'].split(' / ') if x.strip()]
            if r['niveau'] not in ('1', '2', '3'):
                errors.append(where + ' : niveau 1, 2 ou 3')
                continue
            if len(bad) != 3 or len(set(bad + [r['bonne_reponse']])) != 4:
                errors.append(where + ' : une bonne réponse et trois pièges différents')
            if (c['rubrique'], r['question']) in seen:
                errors.append(where + ' : question en double')
            seen.add((c['rubrique'], r['question']))
            out.append({'k': c['rubrique'], 'd': int(r['niveau']), 'q': r['question'], 'ok': r['bonne_reponse'], 'ko': bad,
                        'e': r['explication'], 't': r.get('texte', ''), 'u': c['cours']})
    if errors:
        sys.exit('\n'.join(errors))
    balance(out)
    with open(os.path.join(ROOT, 'questions-data.js'), 'w', encoding='utf-8') as f:
        f.write('/* Généré par outils/questions_vers_js.py à partir de donnees/ : modifier les .tsv, pas ce fichier. */\n')
        f.write('window.QUESTIONS_DATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(len(out), 'questions')


main()
