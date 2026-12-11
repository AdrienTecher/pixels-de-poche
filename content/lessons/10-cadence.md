---
title: "Une vitesse réglée par l'horloge"
summary: "Fais avancer un carré à intervalles réguliers et change sa cadence avec une touche."
kind: interactif
starter: |
  from kandinsky import *
  from time import *

  bleu = color(0, 0, 255)
  blanc = color(255, 255, 255)
  x = 0
  while True:
      fill_rect(x, 100, 20, 20, bleu)
      sleep(0.08)
      fill_rect(x, 100, 20, 20, blanc)
      x = x + 5
      if x > 300:
          x = 0
solution: |
  from kandinsky import *
  from ion import *
  from time import *

  blanc = color(255, 255, 255)
  bleu = color(0, 0, 255)
  orange = color(255, 130, 0)
  pas = 0.08
  prochain = monotonic() + pas
  x = 0
  fill_rect(x, 100, 20, 20, bleu)
  while True:
      if monotonic() >= prochain:
          prochain = prochain + pas
          fill_rect(x, 100, 20, 20, blanc)
          vitesse = 5
          couleur = bleu
          if keydown(KEY_RIGHT):
              vitesse = 10
              couleur = orange
          x = x + vitesse
          if x > 300:
              x = 0
          fill_rect(x, 100, 20, 20, couleur)
      sleep(0.01)
defi: |
  Garde le même pas de temps et fais avancer le carré de **10 pixels au lieu de 5** tant que la flèche de droite est enfoncée. Fais-le passer à l'orange à cette vitesse, puis revenir au bleu quand tu relâches.
golden:
  ms: 4200
  keys:
    - {at: 800, key: KEY_RIGHT, down: true}
    - {at: 1920, key: KEY_RIGHT, down: false}
    - {at: 3500, key: KEY_RIGHT, down: true}
  seed: 10
---

Tu vas faire avancer un carré au rythme d'une horloge. Il parcourra la même distance par pas de temps sur ton ordinateur et sur la calculatrice.

## Séparer le calcul de l'attente

Une vraie calculatrice exécute Python beaucoup plus lentement que ton ordinateur dans le navigateur. Si un carré avance une fois à chaque tour d'une boucle, il avance autant de fois que la machine peut faire de tours. Même une pause de durée égale à la fin de chaque tour laisse s'ajouter le temps passé à calculer et à dessiner.

On peut donner des rendez-vous au programme. À chaque rendez-vous, le jeu avance d'un pas. `monotonic()`, dans le module `time`, lit une horloge en secondes. Ici, on prévoit un prochain rendez-vous, puis on ajoute toujours le même intervalle.

## Avancer à chaque rendez-vous

```python
from kandinsky import *
from time import *

bleu = color(0, 0, 255)
blanc = color(255, 255, 255)
x = 0
pas = 0.08
prochain = monotonic() + pas
fill_rect(x, 100, 20, 20, bleu)

while True:
    if monotonic() >= prochain:
        prochain = prochain + pas
        fill_rect(x, 100, 20, 20, blanc)
        x = x + 5
        if x > 300:
            x = 0
        fill_rect(x, 100, 20, 20, bleu)
    sleep(0.01)
```

`pas` fixe l'intervalle à 0,08 seconde. Le premier rendez-vous est à cette distance de la lecture initiale. `>=` accepte aussi une lecture un peu tardive. `prochain = prochain + pas` décale le rendez-vous **à partir de l'heure prévue**. Ainsi, un petit retard de dessin ne décale pas tout le programme.

À chaque rendez-vous, le blanc efface l'ancien carré, le déplacement ajoute cinq pixels et le bleu marque la nouvelle position. `sleep(0.01)` évite de lire l'horloge sans arrêt entre deux rendez-vous. Si le dessin prend régulièrement plus de temps que `pas`, choisis un intervalle plus long ou un dessin plus léger.

Pour doubler la vitesse à la demande, change le nombre de pixels parcourus quand tu lis la flèche. Laisse l'horloge donner les mêmes rendez-vous.
