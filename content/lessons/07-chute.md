---
title: "Une pluie de carrés"
summary: "Fais tomber trois gouttes indépendantes qui réapparaissent en haut de l’écran."
kind: interactif
prediction:
  question: "La liste ys contient [38, 85, 130]. Tu ajoutes 4 à ys[1]. Combien vaut maintenant ys[1] ?"
  options:
    - { label: "42", feedback: "Tu as ajouté 4 au premier nombre. Il porte le numéro 0. Avance d’une place dans la liste." }
    - { label: "134", feedback: "130 porte le numéro 2. Commence à compter à zéro." }
    - { label: "89", correct: true, feedback: "L’indice 1 désigne la deuxième goutte. Son ordonnée passe de 85 à 89. Les deux autres restent en place." }
hint: "Choisis le pas juste avant de parcourir la liste des gouttes. Utilise ce même pas pour chacune."
observe: "Pendant une chute, appuie sur la flèche du bas et relâche-la. Les trois gouttes doivent changer de vitesse ensemble sans changer de couloir."
starter: |
  from kandinsky import *
  from time import *

  bleu = color(0, 0, 255)
  blanc = color(255, 255, 255)
  y = 30
  while y <= 210:
      fill_rect(48, y, 12, 12, bleu)
      sleep(0.06)
      fill_rect(48, y, 12, 12, blanc)
      y = y + 6
solution: |
  from kandinsky import *
  from ion import *
  from random import *
  from time import *

  bleu = color(0, 0, 255)
  blanc = color(255, 255, 255)
  xs = [48, 152, 256]
  ys = [38, 85, 130]
  for i in range(len(ys)):
      fill_rect(xs[i], ys[i], 12, 12, bleu)
  while True:
      pas = 4
      if keydown(KEY_DOWN):
          pas = 12
      for i in range(len(ys)):
          fill_rect(xs[i], ys[i], 12, 12, blanc)
          ys[i] = ys[i] + pas
          if ys[i] > 210:
              ys[i] = 24
              xs[i] = randint(30 + i * 100, 84 + i * 100)
          fill_rect(xs[i], ys[i], 12, 12, bleu)
      sleep(0.06)
defi: |
  Fais tomber trois gouttes, chacune dans son couloir. Quand tu tiens la flèche du bas, elles descendent de **12 pixels par tour**. Quand tu la relâches, elles descendent de 4. Elles continuent de réapparaître en haut à des endroits tirés au sort.
golden:
  ms: 4600
  keys:
    - {at: 360, key: KEY_DOWN, down: true}
    - {at: 2280, key: KEY_DOWN, down: false}
  seed: 7
---

Tu vas faire pleuvoir trois gouttes. Elles tombent chacune dans leur couloir. Quand l’une sort en bas, elle revient en haut sans attendre les autres.

## Ranger les positions dans des listes

```python
from kandinsky import *

bleu = color(0, 0, 255)
xs = [48, 152, 256]
ys = [38, 85, 130]
for i in range(len(ys)):
    fill_rect(xs[i], ys[i], 12, 12, bleu)
```

Les crochets de `[48, 152, 256]` forment une liste. Il y a trois valeurs dans `xs` et trois autres dans `ys`. Avec `i`, numéro de la goutte, tu retrouves son abscisse et son ordonnée dans les deux listes. Le premier numéro est 0. `xs[0]` donne 48 et `ys[0]` donne 38.

L’appel `len(ys)` donne le nombre de valeurs. La boucle passe ainsi par les indices 0, 1 et 2. À chaque position, le dessin pose un carré de 12 pixels. Si tu ajoutes une goutte, ajoute une valeur dans chaque liste.

## Faire revenir les gouttes

```python
from kandinsky import *
from random import *
from time import *

bleu = color(0, 0, 255)
blanc = color(255, 255, 255)
xs = [48, 152, 256]
ys = [38, 85, 130]
while True:
    for i in range(len(ys)):
        fill_rect(xs[i], ys[i], 12, 12, blanc)
        ys[i] = ys[i] + 4
        if ys[i] > 210:
            ys[i] = 24
            xs[i] = randint(30 + i * 100, 84 + i * 100)
        fill_rect(xs[i], ys[i], 12, 12, bleu)
    sleep(0.06)
```

À chaque tour, le blanc efface une goutte avant que `ys[i]` augmente de quatre. Sous `if ys[i] > 210:`, la goutte remonte à la ligne 24. La fonction `randint` tire un entier entre ses deux arguments, bornes comprises. Elle vient du module `random`. Pour la goutte 0, l’intervalle va de 30 à 84. Les deux autres couloirs sont décalés de 100 et 200 pixels. Ainsi, chaque goutte peut s’effacer sans effacer sa voisine.

La pause est en dehors de la boucle `for`. Les trois gouttes sont mises à jour avant la même pause. Pour les accélérer ensemble, choisis le pas une fois, juste avant le `for`. Reprends `keydown(KEY_DOWN)` pour décider du pas. Relâche la flèche pendant une chute et observe les trois gouttes ralentir ensemble. Chacune garde sa place dans son couloir.
