---
title: "Un écran qui répond aux touches"
summary: "Fabrique un indicateur qui change quand tu tiens une flèche enfoncée."
kind: interactif
prediction:
  question: "Tu tiens les deux flèches. Le programme teste d’abord la gauche avec if, puis la droite avec elif. Quel message s’affiche ?"
  options:
    - { label: "Gauche", correct: true, feedback: "Le premier test est vrai. Python exécute sa branche et ignore le elif." }
    - { label: "Droite", feedback: "Python ne teste le elif que si la première condition est fausse. La gauche est enfoncée." }
    - { label: "Les deux", feedback: "Le programme n’a pas encore de cas pour les deux touches. Cherche le premier test qui réussit." }
hint: "Teste d’abord la situation la plus précise. Le mot and impose que les deux touches soient enfoncées au même instant."
observe: "Tiens gauche, ajoute droite, puis relâche gauche. Tu dois lire « Gauche », « Les deux », puis « Droite »."
starter: |
  from kandinsky import *
  from ion import *

  if keydown(KEY_LEFT):
      draw_string("Gauche", 50, 100)
  else:
      draw_string("Au repos", 50, 100)
solution: |
  from kandinsky import *
  from ion import *
  from time import *

  ancien = ""
  while True:
      if keydown(KEY_LEFT) and keydown(KEY_RIGHT):
          message = "Les deux"
      elif keydown(KEY_LEFT):
          message = "Gauche"
      elif keydown(KEY_RIGHT):
          message = "Droite"
      else:
          message = "Au repos"
      if message != ancien:
          draw_string(message + "        ", 50, 100)
          ancien = message
      sleep(0.04)
defi: |
  Fais afficher « Les deux » quand tu tiens les deux flèches horizontales ensemble. Relâche une flèche pour retrouver l’autre direction à l’écran.
golden:
  ms: 3600
  keys:
    - {at: 240, key: KEY_LEFT, down: true}
    - {at: 760, key: KEY_RIGHT, down: true}
    - {at: 1280, key: KEY_LEFT, down: false}
    - {at: 1920, key: KEY_RIGHT, down: false}
    - {at: 2800, key: KEY_LEFT, down: true}
    - {at: 3200, key: KEY_RIGHT, down: true}
  seed: 5
---

Tu vas fabriquer un indicateur. Il affiche le nom de la flèche que tu tiens enfoncée. Le code de départ lit le clavier une seule fois. Avec une boucle, l’écran répondra aussi aux touches que tu presses après le lancement.

## Lire le clavier à chaque tour

```python
from kandinsky import *
from ion import *
from time import *

ancien = ""
while True:
    if keydown(KEY_LEFT):
        message = "Gauche"
    elif keydown(KEY_RIGHT):
        message = "Droite"
    else:
        message = "Au repos"

    if message != ancien:
        draw_string(message + "        ", 50, 100)
        ancien = message
    sleep(0.04)
```

Le module `ion` permet de lire les touches. Le nom `KEY_LEFT` désigne la flèche de gauche. L’appel `keydown(KEY_LEFT)` vaut `True` tant que tu la tiens enfoncée. Le mot `elif` teste la flèche de droite seulement si le premier test était faux. Le mot `else` choisit le message affiché quand les deux flèches sont relâchées.

La variable `ancien` commence avec un texte vide. Le signe `!=` signifie « différent de ». Si le message change, `draw_string` l’écrit en `(50, 100)`. Les espaces ajoutés à la fin peignent du blanc derrière la fin de l’ancien mot. Ensuite, `ancien = message` mémorise ce qui vient d’être écrit. Avec `sleep(0.04)`, une courte pause sépare chaque lecture de la suivante.

## Tester deux touches ensemble

Lance l’exemple, puis sélectionne l’écran de la calculatrice si tu as cliqué ailleurs. Essaie gauche, droite, puis relâche les touches. Si tu tiens les deux flèches avec le clavier de l’ordinateur, le premier test l’emporte. Tu lis « Gauche ». Garde la droite enfoncée et relâche seulement la gauche. Le texte change dès la lecture suivante.

Ajoute un test `if keydown(KEY_LEFT) and keydown(KEY_RIGHT):` tout en haut de la série. Le mot `and` exige que les deux tests soient vrais au même tour. La branche « Gauche » peut alors démarrer par `elif`, comme celle de droite. Le test des deux flèches, le plus précis, passe en premier.
