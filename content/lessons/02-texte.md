---
title: "Une enseigne pour l'atelier"
summary: "Écris une enseigne en couleur et compose une ligne de texte avec un nombre."
kind: dessin
starter: |
  from kandinsky import *

  bleu = color(0, 0, 255)
  blanc = color(255, 255, 255)
  fill_rect(30, 55, 260, 100, bleu)
  draw_string("Atelier", 50, 70, blanc, bleu)
solution: |
  from kandinsky import *

  bleu = color(0, 0, 255)
  blanc = color(255, 255, 255)
  jaune = color(255, 255, 0)
  places = 7
  ligne = "Places : " + str(places)
  fill_rect(30, 55, 260, 100, bleu)
  draw_string("Atelier", 50, 70, blanc, bleu)
  draw_string(ligne, 50, 105, jaune, bleu)
defi: |
  Garde « Atelier » et affiche **Places : 7** en jaune sur le panneau bleu à partir de `(50, 105)`. Fais le nombre avec la variable `places` et construis le texte dans la variable `ligne`.
check: |
  assert globals().get("places") == 7, "Donne la valeur 7 à la variable places."
  assert globals().get("ligne") == "Places : 7", "Construis le texte Places : 7 dans la variable ligne."
  assert get_pixel(40, 100) == (0, 0, 248), "Garde le panneau bleu derrière le texte."
  for x1, y1, x2, y2, couleur, message in (
      (50, 70, 120, 88, (248, 252, 248), "Garde le titre Atelier en blanc."),
      (50, 105, 150, 123, (248, 252, 0), "Affiche la ligne en jaune à partir de (50, 105)."),
  ):
      trouve = False
      for x in range(x1, x2):
          for y in range(y1, y2):
              if get_pixel(x, y) == couleur:
                  trouve = True
                  break
          if trouve:
              break
      assert trouve, message
  assert get_pixel(139, 105) == (0, 0, 248), "Mets du bleu derrière les lettres de la deuxième ligne."
golden:
  ms: 500
  keys: []
  seed: 2
---

Tu vas fabriquer une enseigne pour un atelier. Elle portera un titre et le nombre de places disponibles. Tu pourras changer le nombre sans retaper la phrase.

## Écrire sur un panneau

```python
from kandinsky import *

bleu = color(0, 0, 255)
blanc = color(255, 255, 255)
fill_rect(30, 55, 260, 100, bleu)
draw_string("Atelier", 50, 70, blanc, bleu)
```

`fill_rect` prépare un panneau bleu de 260 pixels sur 100. Dans `draw_string`, le premier argument est le texte entre guillemets. Les nombres 50 et 70 placent le coin en haut à gauche de ce texte. `blanc` colore les lettres et `bleu` remplit le fond derrière elles.

Essaie un fond blanc avec des lettres bleues. Tu verras un petit cadre clair sur le panneau. Pour que le fond des lettres se fonde dans le panneau, reprends la couleur du rectangle en dernier argument.

Chaque caractère occupe 10 pixels de large et 18 pixels de haut. Même un espace prend de la place. Avec sept lettres, « Atelier » occupe 70 pixels de large. Si tu écris près du bord droit, la suite du texte ne descend pas toute seule à la ligne.

## Mettre un nombre dans le texte

```python
from kandinsky import *

places = 4
ligne = "Places : " + str(places)
draw_string(ligne, 50, 105)
```

`places` contient le nombre 4. `str(places)` fabrique le texte `"4"` à partir de ce nombre. Le signe `+` colle ce texte à la fin de `"Places : "`. L'espace juste avant le guillemet laisse un blanc après les deux-points.

Ici, l'appel à `draw_string` prend le texte déjà composé et le place en `(50, 105)`. Avec seulement ces trois arguments, les lettres sont noires sur fond blanc.

Essaie avec 12 places. Puis reprends ton panneau bleu et prépare la deuxième ligne dans l'éditeur. Sa hauteur suffit pour laisser un peu de bleu entre le titre et elle.
