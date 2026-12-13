---
title: "Une maison en rectangles"
summary: "Dessine une maison avec une façade, deux fenêtres et une porte."
kind: dessin
prediction:
  question: "Le mur commence à x = 80 et fait 160 pixels de large. Quelle est sa dernière colonne ?"
  options:
    - { label: "239", correct: true, feedback: "La colonne 80 compte déjà pour un pixel. En avançant de 159 colonnes, tu arrives à 239." }
    - { label: "240", feedback: "À 240, tu as déjà avancé de 160 colonnes. Compte aussi celle du départ." }
    - { label: "160", feedback: "160 donne la largeur du mur. Repère d’abord la colonne où commence le mur." }
hint: "Les deux fenêtres ont la même hauteur de départ. Pour placer la porte, additionne son y et sa hauteur, puis compare avec le mur."
observe: "Le bas de la porte et celui du mur sont sur la ligne 189. La ligne 190 est blanche."
starter: |
  from kandinsky import *

  sable = color(255, 220, 100)
  fill_rect(80, 95, 160, 95, sable)
solution: |
  from kandinsky import *

  sable = color(255, 220, 100)
  bleu = color(0, 0, 255)
  vert = color(0, 255, 0)
  fill_rect(80, 95, 160, 95, sable)
  fill_rect(100, 115, 24, 24, bleu)
  fill_rect(196, 115, 24, 24, bleu)
  fill_rect(145, 145, 30, 45, vert)
defi: |
  Garde la façade et les deux fenêtres bleues. Ajoute une porte verte de 30 pixels sur 45.
  Utilise `color(0, 255, 0)` pour le vert.
  Place son coin en `(145, 145)`. Son bas doit arriver au ras de la façade.
check: |
  from kandinsky import color as couleur_attendue

  sable_attendu = couleur_attendue(255, 220, 100)
  bleu_attendu = couleur_attendue(0, 0, 255)
  vert_attendu = couleur_attendue(0, 255, 0)
  assert get_pixel(90, 100) == sable_attendu, "Garde la façade couleur sable.\n(90, 100)"
  for origine in (100, 196):
      for x in range(origine, origine + 24):
          for y in range(115, 139):
              assert get_pixel(x, y) == bleu_attendu, "Vérifie la taille et la place des deux fenêtres bleues.\n" + str((x, y))
  for x in range(145, 175):
      for y in range(145, 190):
          assert get_pixel(x, y) == vert_attendu, "Remplis les 30 pixels sur 45 de la porte avec le vert demandé.\n" + str((x, y))
  for x in (144, 175):
      assert get_pixel(x, 160) == sable_attendu, "La porte déborde sur le côté.\n" + str((x, 160))
  assert get_pixel(160, 144) == sable_attendu, "La porte commence à y = 145.\n(160, 144)"
  assert get_pixel(160, 190) == couleur_attendue(255, 255, 255), "La porte s’arrête au bas de la façade.\n(160, 190)"
golden:
  ms: 500
  keys: []
  seed: 1
---

Tu vas dessiner une maison en posant des rectangles les uns sur les autres. Le premier rectangle sera le mur. Tu y placeras ensuite deux fenêtres de la même taille, près des bords gauche et droit.

## Poser le mur

```python
from kandinsky import *

sable = color(255, 220, 100)
fill_rect(80, 95, 160, 95, sable)
```

La ligne `sable = ...` donne un nom à une couleur. Dans `color(255, 220, 100)`, beaucoup de rouge et de vert donnent du jaune. Un peu de bleu adoucit le mélange.

Les deux premiers nombres de `fill_rect` placent le coin en haut à gauche, à `x = 80` et `y = 95`. Les deux suivants donnent la largeur (160 pixels) et la hauteur (95 pixels). Le dernier argument est la couleur qui remplit l’intérieur du rectangle.

Le mur occupe les lignes 95 à 189. Tu peux viser `y = 189` avec la loupe pour trouver le dernier pixel du mur sur une colonne.

## Peindre les fenêtres

```python
from kandinsky import *

sable = color(255, 220, 100)
bleu = color(0, 0, 255)
fill_rect(80, 95, 160, 95, sable)
fill_rect(100, 115, 24, 24, bleu)
fill_rect(196, 115, 24, 24, bleu)
```

Dans `color(0, 0, 255)`, seule la lumière bleue est allumée. Les deux fenêtres démarrent à la hauteur 115 et mesurent chacune 24 pixels de côté. Le premier nombre passe de 100 à 196 pour déplacer la deuxième vers la droite.

L’ordre des lignes compte. Dessine les fenêtres après le mur pour qu’elles restent visibles. Si tu traces le mur en dernier, sa couleur recouvre les fenêtres.

Ajoute les deux fenêtres dans ton éditeur. Tu peux poser une porte au ras du mur. Additionne alors la position de départ de la porte et sa hauteur. À partir de 145, une hauteur de 45 donne 190. Le dernier pixel peint est donc à 189, comme pour le mur.
