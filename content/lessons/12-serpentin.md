---
title: "Projet : Serpentin"
summary: "Guide un serpent de case en case. Fais-le grandir sans heurter les bords ni son corps."
kind: projet
game:
  title: Serpentin
  instructions: "Tourne avec les flèches pour manger les graines au point noir. Évite les bords et ta queue."
prediction:
  question: "La tête est en (4, 4) et avance vers la droite. Tu appuies sur la flèche du haut avant le prochain pas. Où arrive la tête ?"
  options:
    - { label: "(5, 4)", feedback: "La tête irait en (5, 4) si elle continuait tout droit. Quand elle monte, quelle coordonnée change ?" }
    - { label: "(4, 3)", correct: true, feedback: "Pour monter, tu gardes la colonne 4 et tu enlèves 1 au numéro de ligne." }
    - { label: "(4, 5)", feedback: "Ajouter 1 à la ligne fait descendre la tête." }
hint: "Le nombre de graines mangées décide de la couleur suivante. Utilise ce même nombre avant de l’augmenter pour attribuer les points."
observe: "Après une graine rouge puis une dorée, le score doit être de 4 et le corps doit compter cinq cases. La prochaine graine est rouge."
starter: |
  from kandinsky import *

  vert = color(0, 170, 95)
  rouge = color(255, 75, 70)

  def case(position, couleur):
      x, y = position
      gauche, haut = 32 + x * 16, 40 + y * 16
      fill_rect(gauche, haut, 15, 15, couleur)
      if couleur == rouge:
          fill_rect(gauche + 4, haut + 4, 7, 7, color(0, 0, 0))

  corps = [(4, 4), (3, 4), (2, 4)]
  for position in corps:
      case(position, vert)
  case((7, 4), rouge)
solution: |
  from kandinsky import *
  from ion import *
  from random import *
  from time import *

  blanc = color(255, 255, 255)
  fond = color(238, 241, 232)
  vert = color(0, 170, 95)
  rouge = color(255, 75, 70)
  dore = color(225, 160, 0)

  def case(position, couleur):
      x, y = position
      gauche, haut = 32 + x * 16, 40 + y * 16
      fill_rect(gauche, haut, 15, 15, couleur)
      if couleur == rouge:
          fill_rect(gauche + 4, haut + 4, 7, 7, color(0, 0, 0))
      if couleur == dore:
          for i in range(3):
              fill_rect(gauche + 2 + i * 4, haut + 4, 3, 7, color(0, 0, 0))

  def direction(dx, dy):
      if dy != 0 and keydown(KEY_LEFT):
          return -1, 0
      if dy != 0 and keydown(KEY_RIGHT):
          return 1, 0
      if dx != 0 and keydown(KEY_UP):
          return 0, -1
      if dx != 0 and keydown(KEY_DOWN):
          return 0, 1
      return dx, dy

  def attends_direction(dx, dy):
      suivante = (dx, dy)
      for lecture in range(17):
          virage = direction(dx, dy)
          if virage != (dx, dy):
              suivante = virage
          sleep(0.01)
      return suivante

  def graine_libre(corps):
      debut = randint(0, 159)
      for pas in range(160):
          n = (debut + pas) % 160
          position = (n % 16, n // 16)
          if position not in corps:
              return position

  def partie():
      fill_rect(0, 0, 320, 222, blanc)
      fill_rect(32, 40, 256, 160, fond)
      corps = [(4, 4), (3, 4), (2, 4)]
      graine = (7, 4)
      dx, dy, prises, score = 1, 0, 0, 0
      draw_string("Score : 0", 32, 8)
      for position in corps:
          case(position, vert)
      case(graine, rouge)
      while True:
          dx, dy = attends_direction(dx, dy)
          x, y = corps[0]
          tete = (x + dx, y + dy)
          if not (0 <= tete[0] < 16 and 0 <= tete[1] < 10):
              return "Bord atteint"
          mange = tete == graine
          if tete in corps and (mange or tete != corps[-1]):
              return "Choc avec le corps"
          if not mange:
              case(corps.pop(), fond)
          corps.insert(0, tete)
          case(tete, vert)
          if mange:
              points = 1
              if prises % 2 == 1:
                  points = 3
              score = score + points
              prises = prises + 1
              draw_string("Score : " + str(score), 32, 8)
              if len(corps) == 160:
                  return "Grille remplie"
              graine = graine_libre(corps)
              couleur = rouge
              if prises % 2 == 1:
                  couleur = dore
              case(graine, couleur)

  while True:
      message = partie()
      fill_rect(54, 75, 212, 62, blanc)
      draw_string(message, 70, 81)
      draw_string("OK pour rejouer", 70, 108)
      while keydown(KEY_OK):
          sleep(0.05)
      while not keydown(KEY_OK):
          sleep(0.05)
defi: |
  Fais alterner une graine **rouge** valant un point et une graine **dorée** valant trois points. Le serpent doit grandir d’une seule case, quelle que soit la graine. Après deux graines, il doit avoir gagné quatre points et deux cases.
golden:
  ms: 1200
  keys:
    - {at: 635, key: KEY_UP, down: true}
    - {at: 655, key: KEY_UP, down: false}
    - {at: 960, key: KEY_LEFT, down: true}
    - {at: 980, key: KEY_LEFT, down: false}
  seed: 162
---

Tu vas guider un serpent sur une grille de 16 colonnes et 10 lignes. Mange les graines pour grandir. Si la tête rencontre un bord ou une case occupée par son corps, la partie s’arrête.

## 1. Dessine trois cases

Lance le code de départ. Le corps est une liste de couples `(colonne, ligne)`, de la tête à la queue. Remplace `(4, 4)` par `(4, 5)` pour voir la tête descendre d’une ligne, puis remets-la à sa place.

La fonction `case` reçoit un couple et une couleur. Elle multiplie les coordonnées par 16 pour les convertir en pixels. Elle ajoute ensuite 32 et 40 pour laisser une marge. Les carrés de 15 pixels laissent un jour d’un pixel entre voisins. Le point noir distingue la graine des cases du serpent. Il mesure 7 pixels de côté. Combien de pixels reste-t-il de chaque côté du point ?

## 2. Ajoute les virages

Ajoute `from ion import *` et `from time import *` sous l’import de `kandinsky`.
Insère `direction` et `attends_direction` après `case` et garde tes couleurs. Après ton dessin, initialise `dx` et `dy`, puis ajoute la boucle de test.

```python
from kandinsky import *
from ion import *
from time import *

def direction(dx, dy):
    if dy != 0 and keydown(KEY_LEFT):
        return -1, 0
    if dy != 0 and keydown(KEY_RIGHT):
        return 1, 0
    if dx != 0 and keydown(KEY_UP):
        return 0, -1
    if dx != 0 and keydown(KEY_DOWN):
        return 0, 1
    return dx, dy

def attends_direction(dx, dy):
    suivante = (dx, dy)
    for lecture in range(17):
        virage = direction(dx, dy)
        if virage != (dx, dy):
            suivante = virage
        sleep(0.01)
    return suivante

dx, dy = 1, 0
while True:
    dx, dy = attends_direction(dx, dy)
    draw_string(str(dx) + ", " + str(dy) + "  ", 32, 8)
```

`dx` et `dy` donnent le déplacement en cases. Avec `(1, 0)`, le serpent avance d’une case à droite. En mouvement vertical, `dy` est différent de zéro. Le serpent peut alors tourner à gauche ou à droite. Les deux tests suivants permettent le virage depuis une direction horizontale. Ainsi, une flèche opposée au déplacement ne fait pas demi-tour. Le dernier `return` garde la direction si aucun virage n’est accepté. L’affichage te permet de tester les flèches avant de faire bouger le corps.

Comme dans la leçon 11, une pause de 10 millisecondes sépare deux lectures. Le dernier virage autorisé reste en mémoire jusqu’au déplacement, même si tu relâches la flèche.

## 3. Fais avancer et grandir le corps

Garde les trois fonctions et ajoute `from random import *` aux imports. Ajoute `blanc` et `fond` à côté de `vert` et `rouge`.
Retire le dessin de départ et la boucle de test. Ajoute `graine_libre`, `partie` et la boucle qui lance les parties.
Tu peux aussi exécuter le bloc complet.

```python jeu
from kandinsky import *
from ion import *
from random import *
from time import *

blanc = color(255, 255, 255)
fond = color(238, 241, 232)
vert = color(0, 170, 95)
rouge = color(255, 75, 70)

def case(position, couleur):
    x, y = position
    gauche, haut = 32 + x * 16, 40 + y * 16
    fill_rect(gauche, haut, 15, 15, couleur)
    if couleur == rouge:
        fill_rect(gauche + 4, haut + 4, 7, 7, color(0, 0, 0))

def direction(dx, dy):
    if dy != 0 and keydown(KEY_LEFT):
        return -1, 0
    if dy != 0 and keydown(KEY_RIGHT):
        return 1, 0
    if dx != 0 and keydown(KEY_UP):
        return 0, -1
    if dx != 0 and keydown(KEY_DOWN):
        return 0, 1
    return dx, dy

def attends_direction(dx, dy):
    suivante = (dx, dy)
    for lecture in range(17):
        virage = direction(dx, dy)
        if virage != (dx, dy):
            suivante = virage
        sleep(0.01)
    return suivante

def graine_libre(corps):
    debut = randint(0, 159)
    for pas in range(160):
        n = (debut + pas) % 160
        position = (n % 16, n // 16)
        if position not in corps:
            return position

def partie():
    fill_rect(0, 0, 320, 222, blanc)
    fill_rect(32, 40, 256, 160, fond)
    corps = [(4, 4), (3, 4), (2, 4)]
    graine = (7, 4)
    dx, dy, score = 1, 0, 0
    draw_string("Score : 0", 32, 8)
    for position in corps:
        case(position, vert)
    case(graine, rouge)
    while True:
        dx, dy = attends_direction(dx, dy)
        x, y = corps[0]
        tete = (x + dx, y + dy)
        if not (0 <= tete[0] < 16 and 0 <= tete[1] < 10):
            return "Bord atteint"
        mange = tete == graine
        if tete in corps and (mange or tete != corps[-1]):
            return "Choc avec le corps"
        if not mange:
            case(corps.pop(), fond)
        corps.insert(0, tete)
        case(tete, vert)
        if mange:
            score = score + 1
            draw_string("Score : " + str(score), 32, 8)
            if len(corps) == 160:
                return "Grille remplie"
            graine = graine_libre(corps)
            case(graine, rouge)

while True:
    message = partie()
    fill_rect(54, 75, 212, 62, blanc)
    draw_string(message, 70, 81)
    draw_string("OK pour rejouer", 70, 108)
    while keydown(KEY_OK):
        sleep(0.05)
    while not keydown(KEY_OK):
        sleep(0.05)
```

`graine_libre` part d’une case au hasard parmi 160. Elle passe à la suivante tant que la case appartient au corps. Le reste de la division par 16 donne la colonne. Avec `// 16`, on obtient le quotient entier, donc la ligne. L’opérateur `% 160` permet de revenir à la première case après la dernière.

À chaque pas, ajoute la direction à la tête pour essayer une nouvelle case. Le premier test arrête la partie si la tête sort de la grille. Le test `tete in corps` détecte une case occupée. Tu peux entrer sur la dernière case, `corps[-1]`, quand la queue avance au même tour. Si la tête ne mange pas, `corps.pop()` retire cette queue. Il renvoie sa case pour l’effacer. La méthode `insert(0, tete)` place la tête au début de la liste. Quand le serpent mange, la queue reste et le corps gagne une case.

À 160 cases, la grille est pleine et `partie()` renvoie le message de victoire. Sinon, le jeu dessine une graine libre. Quand `partie()` se termine, la boucle extérieure affiche le message reçu à côté de l’invite pour OK. La partie repart ensuite avec trois cases.

Pour le défi, ajoute `dore = color(225, 160, 0)` aux couleurs. Compte les graines dans une variable séparée du score. Utilise son reste par deux. Il choisit à la fois la couleur affichée et les points de la prochaine prise. Pour rendre le bonus visible, essaie de tracer trois traits noirs sur la graine dorée dans `case`.
