---
title: "Un damier sans dessiner chaque case"
summary: "Remplis une grille en faisant parcourir ses lignes et ses colonnes par deux boucles."
kind: dessin
starter: |
  from kandinsky import *

  bleu = color(0, 0, 255)
  for colonne in range(8):
      x = 64 + colonne * 24
      fill_rect(x, 40, 24, 24, bleu)
solution: |
  from kandinsky import *

  bleu = color(0, 0, 255)
  blanc = color(255, 255, 255)
  for ligne in range(6):
      for colonne in range(8):
          x = 64 + colonne * 24
          y = 40 + ligne * 24
          if (ligne + colonne) % 2 == 0:
              fill_rect(x, y, 24, 24, bleu)
          else:
              fill_rect(x, y, 24, 24, blanc)
defi: |
  Fais un damier de **8 colonnes et 6 lignes**. Place sa première case en `(64, 40)`. Les cases font 24 pixels de côté. Commence en bleu et alterne avec du blanc, aussi bien de gauche à droite que de haut en bas.
check: |
  for ligne in range(6):
      for colonne in range(8):
          couleur = (248, 252, 248)
          if (ligne + colonne) % 2 == 0:
              couleur = (0, 0, 248)
          for dx, dy in ((0, 0), (12, 12), (23, 23)):
              assert get_pixel(64 + colonne * 24 + dx, 40 + ligne * 24 + dy) == couleur, "Vérifie la couleur et la taille de la case en ligne " + str(ligne + 1) + ", colonne " + str(colonne + 1) + "."
  for x, y in ((63, 40), (256, 64), (64, 39), (88, 184)):
      assert get_pixel(x, y) == (248, 252, 248), "Le damier dépasse du rectangle demandé."
golden:
  ms: 500
  keys: []
  seed: 3
---

Tu vas dessiner un damier à partir d'une rangée de carrés. Deux boucles suffisent pour donner une adresse à chaque case, même si tu changes la taille de la grille.

## Remplir une grille

```python
from kandinsky import *

bleu = color(0, 0, 255)
for ligne in range(3):
    for colonne in range(4):
        x = 64 + colonne * 24
        y = 40 + ligne * 24
        fill_rect(x, y, 22, 22, bleu)
```

La première boucle prend les numéros de ligne 0, 1 et 2. Pour **chaque** ligne, la deuxième parcourt les colonnes 0 à 3. Regarde les retraits au début des lignes. Le calcul de `x` et de `y` et le dessin sont décalés de deux crans, car ils se répètent dans la boucle des colonnes.

La première case part en `(64, 40)`. Chaque colonne ajoute 24 pixels à `x`. Chaque ligne ajoute 24 pixels à `y`. Le carré bleu mesure 22 pixels de côté. Les deux pixels restants laissent un espace entre les carrés. Mets la largeur et la hauteur à 24 pour voir les cases se rejoindre.

Essaie de prévoir où sera le premier carré de la deuxième ligne. La colonne repart à 0, donc `x` revient à 64. La ligne vaut 1, donc `y` arrive à 64.

## Alterner deux couleurs

```python
from kandinsky import *

for colonne in range(6):
    if colonne % 2 == 0:
        couleur = color(0, 0, 255)
    else:
        couleur = color(255, 255, 255)
    fill_rect(64 + colonne * 24, 40, 24, 24, couleur)
```

`% 2` donne le reste de la division par deux. Pour une colonne paire, le reste vaut 0. Le test `== 0` est alors vrai et `if` choisit le bleu. Dans l'autre cas, `else` choisit le blanc. Le dessin vient après ce choix, avec des carrés de 24 pixels qui se rejoignent.

Pour décaler l'alternance d'une ligne à l'autre, teste le reste de `(ligne + colonne) % 2`. La toute première colonne sera donc bleue sur la ligne 0, blanche sur la ligne 1 et de nouveau bleue sur la ligne 2.
