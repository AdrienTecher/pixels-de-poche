---
title: "Le passage qui détecte ton carré"
summary: "Détecte quand un carré entre dans une zone et compte ses passages."
kind: interactif
prediction:
  question: "Le carré occupe 26 colonnes à partir de x = 110. La zone grise commence à 136, à la même hauteur. Combien de colonnes ont-ils en commun ?"
  options:
    - { label: "Aucune", correct: true, feedback: "Le carré finit en 135. Décale-le d’un pixel à droite et les deux formes partageront la colonne 136." }
    - { label: "Une", feedback: "À partir de 110, compte 26 colonnes en incluant celle du départ. Le bord droit est juste avant 136." }
    - { label: "26", feedback: "Il faudrait que le carré soit entièrement dans la zone. Ici, son bord gauche est encore à l’extérieur." }
hint: "Compare le contact actuel avec celui du tour précédent. Augmente le compteur au passage de False à True, puis mémorise le nouveau contact."
observe: "Arrête-toi dans le passage. Le compteur doit rester à 1. Sors complètement puis entre par l’autre côté pour obtenir 2."
starter: |
  from kandinsky import *
  from ion import *
  from time import *

  blanc = color(255, 255, 255)
  bleu = color(0, 0, 255)
  gris = color(180, 180, 180)
  x = 25
  fill_rect(136, 90, 48, 56, gris)
  fill_rect(x, 105, 26, 26, bleu)
  while True:
      nx = x
      if keydown(KEY_LEFT):
          nx = max(0, x - 5)
      elif keydown(KEY_RIGHT):
          nx = min(294, x + 5)
      if nx != x:
          fill_rect(x, 105, 26, 26, blanc)
          fill_rect(136, 90, 48, 56, gris)
          x = nx
          fill_rect(x, 105, 26, 26, bleu)
      sleep(0.04)
solution: |
  from kandinsky import *
  from ion import *
  from time import *

  def touche(ax, ay, al, ah, bx, by, bl, bh):
      return ax < bx + bl and bx < ax + al and ay < by + bh and by < ay + ah

  blanc = color(255, 255, 255)
  bleu = color(0, 0, 255)
  gris = color(180, 180, 180)
  vert = color(0, 200, 80)
  x = 25
  dedans = False
  passages = 0
  draw_string("Passages : 0", 10, 20)
  fill_rect(136, 90, 48, 56, gris)
  fill_rect(x, 105, 26, 26, bleu)
  while True:
      nx = x
      if keydown(KEY_LEFT):
          nx = max(0, x - 5)
      elif keydown(KEY_RIGHT):
          nx = min(294, x + 5)
      if nx != x:
          fill_rect(x, 105, 26, 26, blanc)
          contact = touche(nx, 105, 26, 26, 136, 90, 48, 56)
          if contact and not dedans:
              passages = passages + 1
              draw_string("Passages : " + str(passages), 10, 20)
          if contact or dedans:
              couleur = gris
              if contact:
                  couleur = vert
              fill_rect(136, 90, 48, 56, couleur)
          dedans = contact
          x = nx
          fill_rect(x, 105, 26, 26, bleu)
      sleep(0.04)
defi: |
  Colore le passage en vert pendant le contact. Ajoute un compteur « Passages » qui avance **une seule fois par entrée**. Sors et entre de nouveau pour le faire avancer.
golden:
  ms: 5100
  keys:
    - {at: 200, key: KEY_RIGHT, down: true}
    - {at: 1750, key: KEY_RIGHT, down: false}
    - {at: 2400, key: KEY_LEFT, down: true}
    - {at: 3880, key: KEY_LEFT, down: false}
    - {at: 4180, key: KEY_RIGHT, down: true}
    - {at: 4860, key: KEY_RIGHT, down: false}
  seed: 8
---

Tu vas faire traverser une zone grise à un carré bleu. La zone s’allumera en vert quand les deux formes auront des pixels en commun. Déplace d’abord le carré du code de départ pour repérer la zone.

## Comparer les bords

```python
from kandinsky import *

def touche(ax, ay, al, ah, bx, by, bl, bh):
    return ax < bx + bl and bx < ax + al and ay < by + bh and by < ay + ah

fill_rect(136, 90, 48, 56, color(180, 180, 180))
fill_rect(118, 105, 26, 26, color(0, 0, 255))
draw_string(str(touche(118, 105, 26, 26, 136, 90, 48, 56)), 10, 20)
```

La ligne `def touche(...)` définit une fonction. Les quatre premiers arguments sont le coin, la largeur et la hauteur du rectangle A. Les quatre suivants décrivent le rectangle B dans le même ordre. Le mot `return` renvoie le résultat du test. Ici, `str` le transforme en texte pour l’écran.

À l’horizontale, `ax < bx + bl` vérifie que le bord gauche de A est avant le bord droit de B. Le test `bx < ax + al` vérifie l’inverse en échangeant les rectangles. Les deux autres comparaisons font le même travail à la verticale. Avec `and`, les quatre tests doivent réussir. À `x = 110`, le carré s’arrête juste avant la zone. Ses derniers pixels sont à 135 et la zone commence à 136.

## Réagir au contact

Place la fonction au-dessus du code de départ. Après avoir effacé l’ancien carré, essaie `contact = touche(nx, 105, 26, 26, 136, 90, 48, 56)`. Utilise bien `nx`, la prochaine position. Dessine alors la zone en vert si `contact` est vrai. Dessine-la en gris sinon, puis replace le carré par-dessus.

Pour compter les entrées, garde la valeur du tour précédent dans `dedans`. Au départ, elle vaut `False`. Compare `contact and not dedans` avant de remplacer `dedans` par `contact`. Ce test passe au premier tour dans la zone. Ensuite, il attend une sortie avant de pouvoir réussir à nouveau. Laisse ton carré immobile au milieu du passage pour vérifier le compteur.
