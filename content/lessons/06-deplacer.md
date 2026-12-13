---
title: "Pilote ton personnage"
summary: "Déplace un personnage dans les quatre directions sans laisser de trace ni sortir de l’écran."
kind: interactif
prediction:
  question: "Le carré mesure 20 pixels de haut. Sur cet écran de 222 lignes, quel y place son bord inférieur tout en bas ?"
  options:
    - { label: "221", feedback: "221 est la ligne du bas. La position y donne le haut du carré." }
    - { label: "202", correct: true, feedback: "Il reste exactement 20 lignes, de 202 à 221 comprises." }
    - { label: "200", feedback: "De 200 à 219, tu dessines bien 20 lignes. Il reste deux lignes vides en dessous." }
hint: "Calcule les deux prochaines coordonnées avant d’effacer. Pour la couleur, une seule des quatre limites atteinte suffit."
observe: "Maintiens deux flèches pour aller dans un coin. Longe le bord, puis reviens au centre. Le carré reste rouge sur le bord et redevient bleu au centre."
starter: |
  from kandinsky import *
  from ion import *
  from time import *

  bleu = color(0, 0, 255)
  blanc = color(255, 255, 255)
  x = 150
  fill_rect(x, 100, 20, 20, bleu)
  while True:
      if keydown(KEY_RIGHT) and x < 300:
          fill_rect(x, 100, 20, 20, blanc)
          x = x + 5
          fill_rect(x, 100, 20, 20, bleu)
      sleep(0.04)
solution: |
  from kandinsky import *
  from ion import *
  from time import *

  bleu = color(0, 0, 255)
  rouge = color(255, 0, 0)
  blanc = color(255, 255, 255)
  x, y = 150, 100
  vitesse = 5
  fill_rect(x, y, 20, 20, bleu)
  while True:
      nx, ny = x, y
      if keydown(KEY_LEFT):
          nx = x - vitesse
      elif keydown(KEY_RIGHT):
          nx = x + vitesse
      if keydown(KEY_UP):
          ny = y - vitesse
      elif keydown(KEY_DOWN):
          ny = y + vitesse
      nx = max(0, min(300, nx))
      ny = max(0, min(202, ny))
      if (nx, ny) != (x, y):
          fill_rect(x, y, 20, 20, blanc)
          x, y = nx, ny
          couleur = bleu
          if x == 0 or x == 300 or y == 0 or y == 202:
              couleur = rouge
          fill_rect(x, y, 20, 20, couleur)
      sleep(0.04)
defi: |
  Pilote le carré avec les quatre flèches. Fais-le devenir **rouge** dès qu’il touche un bord de l’écran, puis **bleu** dès qu’il s’en éloigne.
golden:
  ms: 3800
  keys:
    - {at: 200, key: KEY_RIGHT, down: true}
    - {at: 1500, key: KEY_RIGHT, down: false}
    - {at: 1680, key: KEY_DOWN, down: true}
    - {at: 3000, key: KEY_DOWN, down: false}
  seed: 6
---

Tu vas guider un carré avec les flèches. Il s’arrêtera au bord de l’écran, même si tu continues à appuyer. Le code dans l’éditeur sait déjà aller vers la droite.

## Préparer la nouvelle position

```python
from kandinsky import *
from ion import *
from time import *

bleu = color(0, 0, 255)
blanc = color(255, 255, 255)
x = 150
vitesse = 5
fill_rect(x, 100, 20, 20, bleu)

while True:
    nx = x
    if keydown(KEY_LEFT):
        nx = x - vitesse
    elif keydown(KEY_RIGHT):
        nx = x + vitesse
    nx = max(0, min(300, nx))
    if nx != x:
        fill_rect(x, 100, 20, 20, blanc)
        x = nx
        fill_rect(x, 100, 20, 20, bleu)
    sleep(0.04)
```

La variable `nx` garde la prochaine position. Elle commence avec la valeur de `x`. La flèche de gauche en retire cinq pixels et celle de droite en ajoute cinq. Tant que tu ne touches à rien, `nx` reste égal à `x`.

L’appel `min(300, nx)` prend le plus petit des deux nombres. Il coupe le déplacement à 300, car les 20 pixels du carré doivent rester sur l’écran. Puis `max(0, ...)` prend le plus grand des deux et empêche de passer sous zéro. Le dernier test efface et redessine le carré seulement si sa position a changé. La pause donne du temps entre deux lectures.

## Monter et descendre

Tu peux faire la même chose avec une variable `y`, qui démarre à 100. Tu peux aussi lui associer une variable `ny` pour la position suivante. Prépare `ny` avant de modifier le dessin. Avec `KEY_UP`, enlève `vitesse`. Avec `KEY_DOWN`, ajoute-la. La dernière position permise est `222 - 20`, soit 202.

Teste ensuite `nx != x or ny != y`. Le mot `or` demande qu’au moins une des deux coordonnées ait changé. Efface le carré en `(x, y)`, copie `nx` dans `x` et `ny` dans `y`, puis dessine. Essaie de tenir une flèche horizontale et une flèche verticale ensemble. Les deux coordonnées changent pendant le même tour. Pour tester les limites, garde la flèche du bas enfoncée jusqu’à ce que le carré s’arrête. Le dernier pixel du carré doit se trouver sur la ligne 221.
