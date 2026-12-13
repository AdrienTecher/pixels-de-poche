---
title: "Un damier sans dessiner chaque case"
summary: "Remplis une grille en faisant parcourir ses lignes et ses colonnes par deux boucles."
kind: dessin
prediction:
  question: "Deux boucles dessinent 3 rangées de 4 cases. Combien de fois le programme appelle-t-il la fonction qui dessine une case ?"
  options:
    - { label: "7", feedback: "Tu as additionné les dimensions. Compte quatre dessins pour chacune des trois rangées." }
    - { label: "12", correct: true, feedback: "Chaque rangée demande quatre dessins. Trois rangées en demandent donc douze." }
    - { label: "4", feedback: "Quatre dessins suffisent pour la première rangée. Il en reste encore deux." }
hint: "Si tu alternes les couleurs avec le seul numéro de colonne, tu obtiens des bandes. Ajoute le numéro de ligne avant de tester le reste."
observe: "Dans la première colonne, la case du haut est bleue, la suivante est blanche. Vérifie aussi qu’il n’y a aucun jour entre les cases."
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
  Fais un damier de **8 colonnes et 6 lignes**. Place sa première case en `(64, 40)`. Les cases font 24 pixels de côté.
  Commence en bleu avec `color(0, 0, 255)` et alterne avec le blanc `color(255, 255, 255)`.
  L’alternance va de gauche à droite et de haut en bas.
check: |
  from kandinsky import color as couleur_attendue

  blanc_attendu = couleur_attendue(255, 255, 255)
  bleu_attendu = couleur_attendue(0, 0, 255)
  for ligne in range(6):
      for colonne in range(8):
          couleur = blanc_attendu
          if (ligne + colonne) % 2 == 0:
              couleur = bleu_attendu
          debut_x = 64 + colonne * 24
          debut_y = 40 + ligne * 24
          for x in range(debut_x, debut_x + 24):
              for y in range(debut_y, debut_y + 24):
                  assert get_pixel(x, y) == couleur, "Vérifie la couleur et la taille de la case en ligne " + str(ligne + 1) + ", colonne " + str(colonne + 1) + ".\n" + str((x, y))
  for y in range(40, 184):
      for x in (63, 256):
          assert get_pixel(x, y) == blanc_attendu, "Limite le damier à 8 colonnes à partir de x = 64.\n" + str((x, y))
  for x in range(64, 256):
      for y in (39, 184):
          assert get_pixel(x, y) == blanc_attendu, "Limite le damier à 6 lignes à partir de y = 40.\n" + str((x, y))
golden:
  ms: 500
  keys: []
  seed: 3
---

Tu vas dessiner un damier à partir d’une rangée de carrés. Pour toute taille de grille, deux boucles suffisent à donner une adresse à chaque case.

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

La première boucle prend les numéros de ligne 0, 1 et 2. Pour **chaque** ligne, la deuxième parcourt les colonnes 0 à 3. Regarde les retraits au début des lignes. Le calcul de `x`, celui de `y` et le dessin se répètent dans la boucle des colonnes. Ils sont donc décalés de deux crans.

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

`% 2` donne le reste de la division par deux. Pour une colonne paire, le reste vaut 0. Le test `== 0` est alors vrai et `if` choisit le bleu. Dans l’autre cas, `else` choisit le blanc. Le dessin vient après ce choix, avec des carrés de 24 pixels qui se rejoignent.

Pour décaler l’alternance d’une ligne à l’autre, teste le reste de `(ligne + colonne) % 2`. La première case de la ligne 0 sera bleue. Celle de la ligne 1 sera blanche, celle de la ligne 2 de nouveau bleue.
