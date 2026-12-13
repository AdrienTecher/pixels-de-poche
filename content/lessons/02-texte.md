---
title: "Une enseigne pour l’atelier"
summary: "Écris une enseigne en couleur et compose une ligne de texte avec un nombre."
kind: dessin
prediction:
  question: "Chaque caractère occupe 10 pixels. « Atelier » commence à x = 50. Où commence la case qui suit les sept lettres ?"
  options:
    - { label: "57", feedback: "Tu as compté un seul pixel par lettre. Chaque case en occupe dix." }
    - { label: "119", feedback: "119 est la dernière colonne du « r ». Avance encore d’une colonne." }
    - { label: "120", correct: true, feedback: "Les sept lettres occupent 70 pixels. La prochaine case commence à 50 + 70, donc à 120." }
hint: "Écris d’abord le nombre dans places. Utilise str(places) pour le coller au texte et pense à l’espace après les deux-points."
observe: "Dans ton code, remplace la valeur de places par 12 et relance. Seul le nombre doit changer sur l’enseigne. Remets ensuite 7."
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
  Garde « Atelier » sur le panneau bleu. Affiche `Places : 7` en jaune à partir de `(50, 105)`.
  Utilise `color(255, 255, 0)` pour le jaune.
  Range le nombre dans la variable `places` et construis le texte dans la variable `ligne`.
check: |
  import kandinsky as dessin_attendu

  def premier_ecart(texte, x, y, encre, fond):
      # On dessine le texte attendu par-dessus, puis on rétablit les pixels d’origine.
      largeur = 10 * len(texte)
      pixels = [get_pixel(x + dx, y + dy) for dy in range(18) for dx in range(largeur)]
      dessin_attendu.draw_string(texte, x, y, encre, fond)
      ecart = None
      for i, pixel in enumerate(pixels):
          px, py = x + i % largeur, y + i // largeur
          if get_pixel(px, py) != pixel:
              if ecart is None:
                  ecart = (px, py)
              dessin_attendu.set_pixel(px, py, pixel)
      return ecart

  assert globals().get("places") == 7, "Donne la valeur 7 à la variable places."
  assert globals().get("ligne") == "Places : 7", "Construis le texte Places : 7 dans la variable ligne."
  bleu_attendu = dessin_attendu.color(0, 0, 255)
  blanc_attendu = dessin_attendu.color(255, 255, 255)
  jaune_attendu = dessin_attendu.color(255, 255, 0)
  assert get_pixel(40, 100) == bleu_attendu, "Garde le panneau bleu derrière le texte.\n(40, 100)"
  ecart = premier_ecart("Atelier", 50, 70, blanc_attendu, bleu_attendu)
  assert ecart is None, "Garde le titre Atelier en blanc à sa place.\n" + str(ecart)
  ecart = premier_ecart("Places : 7", 50, 105, jaune_attendu, bleu_attendu)
  assert ecart is None, "Affiche Places : 7 en jaune sur fond bleu à partir de (50, 105).\n" + str(ecart)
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

`fill_rect` prépare un panneau bleu de 260 pixels sur 100. Dans `draw_string`, le premier argument est le texte entre guillemets. Les nombres 50 et 70 placent le coin en haut à gauche de ce texte. Ici, `blanc` colore les lettres. Le dernier, `bleu`, remplit le fond derrière elles.

Essaie un fond blanc avec des lettres bleues. Tu verras un petit cadre clair sur le panneau. Pour raccorder le fond des lettres au panneau, reprends la couleur du rectangle en dernier argument.

Chaque caractère occupe 10 pixels de large et 18 pixels de haut. Même un espace prend de la place. Avec sept lettres, « Atelier » occupe 70 pixels de large. Si tu écris près du bord droit, le texte ne va pas seul à la ligne.

## Mettre un nombre dans le texte

```python
from kandinsky import *

places = 4
ligne = "Places : " + str(places)
draw_string(ligne, 50, 105)
```

`places` contient le nombre 4. `str(places)` fabrique le texte `"4"` à partir de ce nombre. Le signe `+` colle ce texte à la fin de `"Places : "`. L’espace juste avant le guillemet laisse un blanc après les deux-points.

Ici, l’appel à `draw_string` prend le texte déjà composé et le place en `(50, 105)`. Avec seulement ces trois arguments, les lettres sont noires sur fond blanc.

Essaie avec 12 places. Puis reprends ton panneau bleu et prépare la deuxième ligne dans l’éditeur. Placée à la hauteur 105, elle laisse un peu de bleu entre le titre et elle.
