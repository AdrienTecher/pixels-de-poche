---
title: "Une vitesse réglée par l’horloge"
summary: "Fais avancer un carré à intervalles réguliers et change sa cadence avec une touche."
kind: interactif
prediction:
  question: "Le carré avance de 5 pixels toutes les 0,08 seconde. Quelle distance parcourt-il en quatre pas, loin des bords ?"
  options:
    - { label: "5 pixels", feedback: "C’est le déplacement d’un seul pas. Il y en a quatre." }
    - { label: "40 pixels", feedback: "Tu aurais parcouru 40 pixels avec des pas de 10. Chaque pas en vaut ici cinq." }
    - { label: "20 pixels", correct: true, feedback: "Quatre déplacements de 5 pixels donnent 20 pixels en 0,32 seconde." }
hint: "Pour doubler la vitesse, garde les mêmes instants de dessin et change la distance parcourue à chacun."
observe: "Tiens la flèche droite. Le carré orange doit avancer deux fois plus loin entre deux dessins. Quand tu relâches, il redevient bleu."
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
  Garde le même pas de temps. Tant que la flèche de droite reste enfoncée, avance le carré de **10 pixels** par pas. Le reste du temps, garde 5 pixels. Fais-le passer à l’orange à cette vitesse, puis revenir au bleu quand tu relâches.
golden:
  ms: 4200
  keys:
    - {at: 800, key: KEY_RIGHT, down: true}
    - {at: 1920, key: KEY_RIGHT, down: false}
    - {at: 3500, key: KEY_RIGHT, down: true}
  seed: 10
---

Tu vas faire avancer un carré au rythme d’une horloge. Il parcourra la même distance par pas de temps sur ton ordinateur et sur la calculatrice.

## Séparer le calcul de l’attente

Une vraie calculatrice exécute Python beaucoup plus lentement que ton ordinateur dans le navigateur. Un carré peut avancer une fois à chaque tour de boucle. Il avance alors autant que la machine peut faire de tours. Mets même une pause de durée égale à la fin de chaque tour. Le temps passé à calculer et à dessiner s’y ajoute encore.

Tu peux fixer des rendez-vous au programme. À chaque rendez-vous, le jeu avance d’un pas. `monotonic()`, dans le module `time`, lit une horloge en secondes. Ici, tu prévois un prochain rendez-vous, puis tu ajoutes toujours le même intervalle.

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

La variable `pas` fixe l’intervalle à 0,08 seconde. Le premier rendez-vous arrive un intervalle après la lecture initiale. Le signe `>=` accepte aussi une lecture un peu tardive. Avec `prochain = prochain + pas`, le rendez-vous se décale **à partir de l’heure prévue**. Ainsi, un petit retard de dessin ne décale pas tout le programme.

À chaque rendez-vous, le blanc efface l’ancien carré. Le déplacement ajoute cinq pixels et le bleu marque la nouvelle position. Entre deux rendez-vous, l’appel `sleep(0.01)` évite de lire l’horloge sans arrêt. Si le dessin prend régulièrement plus de temps que `pas`, choisis un intervalle plus long. Un dessin plus léger convient aussi.

Pour doubler la vitesse à la demande, change le nombre de pixels parcourus. Fais ce changement quand tu lis la flèche. Laisse l’horloge donner les mêmes rendez-vous.
