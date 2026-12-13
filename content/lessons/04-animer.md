---
title: "Un carré traverse l’écran"
summary: "Fais défiler un carré en effaçant son ancienne position à chaque déplacement."
kind: interactif
prediction:
  question: "Tu dessines un carré de 24 pixels de côté à x = 20 puis à x = 28, à la même hauteur, sans rien effacer. Quelle largeur vois-tu en bleu ?"
  options:
    - { label: "24 pixels", feedback: "Il resterait 24 pixels si tu effaçais le premier carré. Ici, une partie dépasse à gauche." }
    - { label: "48 pixels", feedback: "Les deux carrés se recouvrent. Seuls huit pixels dépassent à droite." }
    - { label: "32 pixels", correct: true, feedback: "Le premier carré occupe 24 colonnes. Le deuxième en ajoute 8, pour un total de 32." }
hint: "Commence par faire un aller entier. Garde l’attente dans la boucle et laisse la touche OK décider si le carré doit bouger."
observe: "Maintiens OK pendant une seconde, puis relâche. Le carré doit repartir du même endroit, sans traînée, puis revenir à gauche."
starter: |
  from kandinsky import *
  from time import *

  bleu = color(0, 0, 255)
  fill_rect(20, 98, 24, 24, bleu)
  sleep(0.5)
  fill_rect(40, 98, 24, 24, bleu)
solution: |
  from kandinsky import *
  from ion import *
  from time import *

  bleu = color(0, 0, 255)
  blanc = color(255, 255, 255)
  x = 0
  fill_rect(x, 98, 24, 24, bleu)
  while True:
      if not keydown(KEY_OK):
          fill_rect(x, 98, 24, 24, blanc)
          x = x + 8
          if x > 296:
              x = 0
          fill_rect(x, 98, 24, 24, bleu)
      sleep(0.06)
defi: |
  Fais partir le carré de `x = 0`. Avance de 8 pixels à chaque tour et repars à gauche après `x = 296`. Fais-le s’immobiliser tant que tu gardes **OK** enfoncée.
golden:
  ms: 3620
  keys:
    - {at: 420, key: KEY_OK, down: true}
    - {at: 1020, key: KEY_OK, down: false}
  seed: 4
---

Tu vas faire traverser l’écran à un carré bleu. Observe d’abord le code dans l’éditeur. Il dessine deux carrés à des instants différents. Le premier reste à l’écran, car rien ne vient le recouvrir.

## Effacer puis dessiner

```python
from kandinsky import *
from time import *

bleu = color(0, 0, 255)
blanc = color(255, 255, 255)
x = 20
fill_rect(x, 98, 24, 24, bleu)
for tour in range(10):
    sleep(0.08)
    fill_rect(x, 98, 24, 24, blanc)
    x = x + 8
    fill_rect(x, 98, 24, 24, bleu)
```

Le module `time` donne accès à `sleep`. L’argument `0.08` est une durée en secondes. La pause laisse le temps de voir le carré avant le déplacement.

La boucle refait dix fois les mêmes gestes. Le premier `fill_rect` dans la boucle remet du blanc à l’ancienne position `(x, 98)`. Ensuite, `x = x + 8` ajoute huit pixels à la coordonnée horizontale et range le résultat dans `x`. Le dernier dessin utilise ce nouveau `x`. Son `y` et sa taille ne changent pas.

Si tu inverses le déplacement et l’effacement, le blanc arrive au mauvais endroit. Essaie une fois pour voir la trace des anciennes positions, puis rétablis l’ordre.

## Traverser plusieurs fois

Remplace la boucle `for` par `while True:` pour continuer jusqu’à ce que tu arrêtes le programme. Après le calcul de `x`, teste `if x > 296:`. Pour un carré de 24 pixels, 296 est la dernière position entièrement visible à l’écran. Dans ce test, remets `x` à zéro. Dessine ensuite le carré, que le test ait été vrai ou faux.

Pour immobiliser le carré, importe `ion` avec `from ion import *`. Place l’effacement, le déplacement et le dessin sous `if not keydown(KEY_OK):` dans la boucle. Ces trois gestes ne se font que si la touche OK est relâchée. Garde `sleep` dans la boucle, même quand le carré est immobile.
