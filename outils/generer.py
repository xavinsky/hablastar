"""Fabrique les questions systématiques de HablaStar à partir des listes ci-dessous : donnees/gen-*.tsv, et leurs
lignes dans donnees/chapitres.tsv. Les autres fichiers de donnees/ sont écrits à la main et ne sont pas touchés.

Usage : python3 -I outils/generer.py && python3 -I outils/questions_vers_js.py
"""
import os
import random

DATA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'donnees')
COURS = '../prepa-espagnol/'
rnd = random.Random(5)  # mêmes pièges à chaque génération : les statistiques des joueurs restent valables


def pairs(text):
    return [tuple(x.strip() for x in item.split('=')) for item in text.split(';') if item.strip()]


def pieges(good, pool, n=3):
    pool = [x for x in dict.fromkeys(pool) if x != good]
    return rnd.sample(pool, n)


# ---------- Lexique : « espagnol=français », par thème ----------
THEMES = {
 'Saluer, se présenter': 'hola=salut ; adiós=au revoir ; buenos días=bonjour (le matin) ; buenas tardes=bonjour (l\'après-midi) ; buenas noches=bonne nuit ; hasta luego=à tout à l\'heure ; hasta mañana=à demain ; gracias=merci ; por favor=s\'il te plaît ; de nada=de rien ; lo siento=je suis désolé ; perdón=pardon ; encantado=enchanté ; el nombre=le prénom ; el apellido=le nom de famille ; el cumpleaños=l\'anniversaire ; la edad=l\'âge ; la dirección=l\'adresse',
 'La famille': 'el padre=le père ; la madre=la mère ; el hermano=le frère ; la hermana=la sœur ; el hijo=le fils ; la hija=la fille (de ses parents) ; el abuelo=le grand-père ; la abuela=la grand-mère ; el tío=l\'oncle ; la tía=la tante ; el primo=le cousin ; la prima=la cousine ; el nieto=le petit-fils ; el sobrino=le neveu ; el marido=le mari ; la mujer=la femme ; los padres=les parents ; el bebé=le bébé',
 'L\'école': 'el instituto=le collège ; la clase=la classe ; el aula=la salle de classe ; el profesor=le professeur ; el alumno=l\'élève ; el compañero=le camarade ; la mochila=le sac à dos ; el estuche=la trousse ; el bolígrafo=le stylo ; el lápiz=le crayon ; la goma=la gomme ; el sacapuntas=le taille-crayon ; las tijeras=les ciseaux ; la regla=la règle ; el pegamento=la colle ; el cuaderno=le cahier ; la hoja=la feuille ; el libro=le livre ; la pizarra=le tableau ; el rotulador=le feutre ; la silla=la chaise ; la mesa=la table ; el recreo=la récréation ; los deberes=les devoirs ; el examen=le contrôle ; la nota=la note ; el comedor=la cantine, la salle à manger ; la biblioteca=la bibliothèque',
 'Les matières': 'las matemáticas=les mathématiques ; la historia=l\'histoire ; la geografía=la géographie ; las ciencias=les sciences ; la lengua=la langue (matière) ; el inglés=l\'anglais ; la música=la musique ; el dibujo=le dessin ; la educación física=le sport à l\'école ; la tecnología=la technologie',
 'La maison': 'la casa=la maison ; el piso=l\'appartement ; la cocina=la cuisine ; el salón=le salon ; el dormitorio=la chambre ; el cuarto de baño=la salle de bain ; el pasillo=le couloir ; el jardín=le jardin ; la escalera=l\'escalier ; la puerta=la porte ; la ventana=la fenêtre ; el tejado=le toit ; la cama=le lit ; el armario=l\'armoire ; el sofá=le canapé ; la lámpara=la lampe ; el espejo=le miroir ; la nevera=le réfrigérateur ; el horno=le four ; la ducha=la douche ; la estantería=l\'étagère ; la alfombra=le tapis ; el reloj=l\'horloge, la montre ; la televisión=la télévision',
 'Les vêtements': 'la camiseta=le tee-shirt ; la camisa=la chemise ; el jersey=le pull ; los pantalones=le pantalon ; los vaqueros=le jean ; la falda=la jupe ; el vestido=la robe ; el abrigo=le manteau ; la chaqueta=la veste ; los calcetines=les chaussettes ; los zapatos=les chaussures ; las zapatillas=les baskets ; las botas=les bottes ; las sandalias=les sandales ; la gorra=la casquette ; el sombrero=le chapeau ; la bufanda=l\'écharpe ; los guantes=les gants ; el bañador=le maillot de bain ; las gafas=les lunettes ; el pijama=le pyjama ; el chándal=le survêtement',
 'Les couleurs': 'rojo=rouge ; azul=bleu ; amarillo=jaune ; verde=vert ; negro=noir ; blanco=blanc ; gris=gris ; marrón=marron ; morado=violet ; naranja=orange ; rosa=rose ; celeste=bleu ciel',
 'Le corps': 'la cabeza=la tête ; el pelo=les cheveux ; la cara=le visage ; los ojos=les yeux ; la nariz=le nez ; la boca=la bouche ; las orejas=les oreilles ; los dientes=les dents ; el cuello=le cou ; el hombro=l\'épaule ; el brazo=le bras ; la mano=la main ; el dedo=le doigt ; la espalda=le dos ; la pierna=la jambe ; la rodilla=le genou ; el pie=le pied ; el estómago=l\'estomac',
 'Le physique et le caractère': 'alto=grand (de taille) ; bajo=petit (de taille) ; delgado=mince ; gordo=gros ; rubio=blond ; moreno=brun ; pelirrojo=roux ; calvo=chauve ; rizado=frisé ; liso=raide (cheveux) ; guapo=beau ; feo=laid ; joven=jeune ; viejo=vieux ; simpático=sympathique ; antipático=antipathique ; gracioso=drôle ; tímido=timide ; hablador=bavard ; trabajador=travailleur ; perezoso=paresseux ; inteligente=intelligent ; generoso=généreux ; tacaño=radin ; valiente=courageux ; tranquilo=calme',
 'Les sentiments': 'contento=content ; triste=triste ; enfadado=fâché ; cansado=fatigué ; aburrido=qui s\'ennuie ; nervioso=nerveux ; preocupado=inquiet ; sorprendido=surpris ; enfermo=malade ; asustado=effrayé',
 'Les aliments': 'el pan=le pain ; la leche=le lait ; el queso=le fromage ; el huevo=l\'œuf ; la carne=la viande ; el pollo=le poulet ; el pescado=le poisson (à manger) ; el jamón=le jambon ; el arroz=le riz ; la sopa=la soupe ; la ensalada=la salade ; las verduras=les légumes ; la patata=la pomme de terre ; el tomate=la tomate ; la zanahoria=la carotte ; la cebolla=l\'oignon ; la lechuga=la laitue ; la manzana=la pomme ; el plátano=la banane ; la naranja=l\'orange (fruit) ; la fresa=la fraise ; la sandía=la pastèque ; el melón=le melon ; la pera=la poire ; las uvas=les raisins ; el limón=le citron ; el melocotón=la pêche ; la piña=l\'ananas ; el azúcar=le sucre ; la sal=le sel ; el aceite=l\'huile ; la mantequilla=le beurre ; el helado=la glace ; el pastel=le gâteau ; el bocadillo=le sandwich ; las galletas=les biscuits ; el zumo=le jus ; el agua=l\'eau',
 'À table': 'el desayuno=le petit-déjeuner ; el almuerzo=le déjeuner ; la merienda=le goûter ; la cena=le dîner ; el plato=l\'assiette ; el vaso=le verre ; la taza=la tasse ; el tenedor=la fourchette ; el cuchillo=le couteau ; la cuchara=la cuillère ; la servilleta=la serviette de table ; la botella=la bouteille',
 'Les animaux': 'el perro=le chien ; el gato=le chat ; el conejo=le lapin ; el pájaro=l\'oiseau ; el pez=le poisson (vivant) ; la tortuga=la tortue ; el ratón=la souris ; el caballo=le cheval ; la vaca=la vache ; el cerdo=le cochon ; la oveja=le mouton ; la gallina=la poule ; el pato=le canard ; el león=le lion ; el tigre=le tigre ; el elefante=l\'éléphant ; el mono=le singe ; el oso=l\'ours ; el lobo=le loup ; la serpiente=le serpent ; la rana=la grenouille ; la ballena=la baleine ; el loro=le perroquet ; la mariposa=le papillon',
 'La ville': 'la calle=la rue ; la plaza=la place ; el parque=le parc ; el colegio=l\'école ; el ayuntamiento=la mairie ; la iglesia=l\'église ; el museo=le musée ; el cine=le cinéma ; el teatro=le théâtre ; el estadio=le stade ; la piscina=la piscine ; el hospital=l\'hôpital ; la farmacia=la pharmacie ; la panadería=la boulangerie ; el supermercado=le supermarché ; el mercado=le marché ; la tienda=le magasin ; la estación=la gare ; el aeropuerto=l\'aéroport ; el banco=la banque ; correos=la poste ; la playa=la plage ; el puente=le pont ; el semáforo=le feu tricolore',
 'Les transports et le chemin': 'el coche=la voiture ; el autobús=le bus ; el tren=le train ; el avión=l\'avion ; el barco=le bateau ; la bicicleta=le vélo ; la moto=la moto ; el metro=le métro ; a pie=à pied ; todo recto=tout droit ; a la derecha=à droite ; a la izquierda=à gauche ; girar=tourner ; cruzar=traverser ; cerca=près ; lejos=loin',
 'La nature et la météo': 'el sol=le soleil ; la luna=la lune ; la estrella=l\'étoile ; el cielo=le ciel ; la nube=le nuage ; la lluvia=la pluie ; la nieve=la neige ; el viento=le vent ; la tormenta=l\'orage ; la niebla=le brouillard ; el arcoíris=l\'arc-en-ciel ; el mar=la mer ; el río=la rivière ; la montaña=la montagne ; el bosque=la forêt ; el árbol=l\'arbre ; la flor=la fleur ; la isla=l\'île ; el campo=la campagne ; el desierto=le désert',
 'Le calendrier': 'lunes=lundi ; martes=mardi ; miércoles=mercredi ; jueves=jeudi ; viernes=vendredi ; sábado=samedi ; domingo=dimanche ; enero=janvier ; febrero=février ; marzo=mars ; abril=avril ; mayo=mai ; junio=juin ; julio=juillet ; agosto=août ; septiembre=septembre ; octubre=octobre ; noviembre=novembre ; diciembre=décembre ; la primavera=le printemps ; el verano=l\'été ; el otoño=l\'automne ; el invierno=l\'hiver ; hoy=aujourd\'hui ; mañana=demain ; ayer=hier ; la semana=la semaine ; el mes=le mois ; el año=l\'année ; el fin de semana=le week-end',
 'Les loisirs': 'el fútbol=le football ; el baloncesto=le basket ; la natación=la natation ; el ciclismo=le cyclisme ; bailar=danser ; cantar=chanter ; nadar=nager ; leer=lire ; dibujar=dessiner ; pintar=peindre ; cocinar=cuisiner ; viajar=voyager ; pasear=se promener ; montar en bici=faire du vélo ; ver la tele=regarder la télé ; escuchar música=écouter de la musique ; jugar a las cartas=jouer aux cartes ; los videojuegos=les jeux vidéo ; el ajedrez=les échecs ; las vacaciones=les vacances',
 'Les métiers': 'el médico=le médecin ; el enfermero=l\'infirmier ; el cocinero=le cuisinier ; el camarero=le serveur ; el panadero=le boulanger ; el bombero=le pompier ; el policía=le policier ; el periodista=le journaliste ; el pintor=le peintre ; el cantante=le chanteur ; el escritor=l\'écrivain ; el agricultor=l\'agriculteur ; el vendedor=le vendeur ; el abogado=l\'avocat (métier) ; el peluquero=le coiffeur ; el actor=l\'acteur',
 'La classe en espagnol': 'escucha=écoute ; repite=répète ; escribe=écris ; lee=lis ; mira=regarde ; abre el libro=ouvre le livre ; cierra la puerta=ferme la porte ; levanta la mano=lève la main ; cállate=tais-toi ; siéntate=assieds-toi ; no entiendo=je ne comprends pas ; ¿cómo se dice?=comment dit-on ? ; más despacio=plus lentement ; tengo una pregunta=j\'ai une question',
}
CONTRAIRES = pairs('alto=bajo ; gordo=delgado ; grande=pequeño ; joven=viejo ; guapo=feo ; bueno=malo ; caliente=frío ; largo=corto ; rápido=lento ; fácil=difícil ; nuevo=antiguo ; limpio=sucio ; abierto=cerrado ; lleno=vacío ; rico=pobre ; fuerte=débil ; contento=triste ; simpático=antipático ; trabajador=perezoso ; claro=oscuro ; caro=barato ; temprano=tarde ; mucho=poco ; siempre=nunca ; antes=después ; dentro=fuera ; encima=debajo ; delante=detrás ; cerca=lejos ; derecha=izquierda ; empezar=terminar ; subir=bajar ; entrar=salir ; abrir=cerrar')
SYNONYMES = pairs('bonito=lindo ; flaco=delgado ; contento=alegre ; empezar=comenzar ; terminar=acabar ; el colegio=la escuela ; el piso=la planta ; me chifla=me encanta ; hablar=charlar ; contestar=responder ; regresar=volver ; el cabello=el pelo ; el rostro=la cara ; anciano=viejo')

lex = []
for theme, text in THEMES.items():
    words = pairs(text)
    es, fr = [w[0] for w in words], [w[1] for w in words]
    for e, f in words:
        lex.append((1, '¿Qué significa « %s » ?' % e, f, pieges(f, fr), '%s : %s. Thème : %s.' % (e, f, theme.lower())))
        lex.append((2, 'Comment dit-on « %s » en espagnol ? (%s)' % (f, theme.lower()), e, pieges(e, es), '%s : %s.' % (f, e)))
    # intrus : trois mots du thème et un d'un autre thème
    other = 'Les animaux' if theme == 'Les vêtements' else 'Les vêtements'
    others = [w for w, _ in pairs(THEMES[other]) if w not in es]
    for _ in range(min(6, len(es) // 3)):
        three = rnd.sample(es, 3)
        intrus = rnd.choice(others)
        lex.append((2, 'Busca el intruso: %s' % ', '.join(rnd.sample(three + [intrus], 4)), intrus, three, 'Les trois autres : %s.' % theme.lower()))
for label, table in (('lo contrario', CONTRAIRES), ('un sinónimo', SYNONYMES)):
    second = [b for _, b in table]
    for a, b in table:
        ban = {a, b} | {x for x, y in table if y == b} | {y for x, y in table if x == a}
        for alike in ({'viejo', 'antiguo'}, {'bajo', 'pequeño'}, {'terminar', 'acabar'}, {'delgado', 'flaco'}):
            if b in alike:
                ban |= alike
        lex.append((2 if label == 'lo contrario' else 3, '¿Cuál es %s de « %s » ?' % (label, a), b,
                    pieges(b, [x for x in second if x not in ban]), '%s / %s.' % (a, b)))

# ---------- Nombres et heures ----------
UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece',
         'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós',
         'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']
TENS = {3: 'treinta', 4: 'cuarenta', 5: 'cincuenta', 6: 'sesenta', 7: 'setenta', 8: 'ochenta', 9: 'noventa'}


def number(n):
    if n < 30:
        return UNITS[n]
    if n == 100:
        return 'cien'
    return TENS[n // 10] + (' y ' + UNITS[n % 10] if n % 10 else '')


for n in range(0, 101):
    near = [x for x in (n + 10, n - 10, n + 1, n - 1, int(str(n)[::-1]), n + 20, n + 2) if 0 <= x <= 100 and x != n]
    near = rnd.sample(list(dict.fromkeys(near)), 3)
    lex.append((1 if n <= 20 else 2 if n < 60 else 3, '¿Cómo se escribe %d?' % n, number(n), [number(x) for x in near], '%d : %s.' % (n, number(n))))
for n, w in ((200, 'doscientos'), (300, 'trescientos'), (500, 'quinientos'), (700, 'setecientos'), (900, 'novecientos'), (1000, 'mil')):
    lex.append((3, '¿Cómo se escribe %d?' % n, w, pieges(w, ['doscientos', 'trescientos', 'cuatrocientos', 'cincocientos', 'quinientos', 'sietecientos', 'setecientos', 'novecientos', 'nuevecientos', 'mil', 'cien']), '%d : %s.' % (n, w)))


def hour(h, m):
    h12 = (h - 1) % 12 + 1
    if m > 30:
        h12 = h12 % 12 + 1
    head = 'Es la una' if h12 == 1 else 'Son las ' + UNITS[h12]
    tail = {0: ' en punto', 15: ' y cuarto', 30: ' y media', 45: ' menos cuarto'}.get(m)
    if tail is None:
        tail = ' y ' + number(m) if m < 30 else ' menos ' + number(60 - m)
    return head + tail


times = [(h, m) for h in range(1, 13) for m in (0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55)]
for h, m in rnd.sample(times, 90):
    good = hour(h, m)
    wrong = [hour(h % 12 + 1, m), hour((h - 2) % 12 + 1, m), hour(h, (60 - m) % 60), hour(h, (m + 15) % 60), hour(h, (m + 30) % 60)]
    lex.append((1 if m == 0 else 2 if m in (15, 30) else 3, '¿Qué hora es? %d:%02d' % (h, m), good, pieges(good, wrong), good + '.'))

# ---------- Conjugaison : présent ----------
PRONOUNS = ['Yo', 'Tú', 'Él', 'Nosotros', 'Vosotros', 'Ellos']
ENDINGS = {'ar': ['o', 'as', 'a', 'amos', 'áis', 'an'], 'er': ['o', 'es', 'e', 'emos', 'éis', 'en'], 'ir': ['o', 'es', 'e', 'imos', 'ís', 'en']}
REGULAR = pairs('hablar=parler ; cantar=chanter ; bailar=danser ; estudiar=étudier ; trabajar=travailler ; escuchar=écouter ; mirar=regarder ; comprar=acheter ; cocinar=cuisiner ; dibujar=dessiner ; nadar=nager ; viajar=voyager ; llegar=arriver ; llevar=porter ; tomar=prendre ; desayunar=petit-déjeuner ; cenar=dîner ; ayudar=aider ; preguntar=demander ; contestar=répondre ; necesitar=avoir besoin ; usar=utiliser ; visitar=visiter ; descansar=se reposer ; comer=manger ; beber=boire ; aprender=apprendre ; comprender=comprendre ; leer=lire ; correr=courir ; vender=vendre ; creer=croire ; responder=répondre ; vivir=vivre ; escribir=écrire ; abrir=ouvrir ; subir=monter ; recibir=recevoir ; compartir=partager')
STEM = {  # infinitif : (voyelle, diphtongue, sens)
 'pensar': ('e', 'ie', 'penser'), 'empezar': ('e', 'ie', 'commencer'), 'cerrar': ('e', 'ie', 'fermer'), 'entender': ('e', 'ie', 'comprendre'),
 'querer': ('e', 'ie', 'vouloir'), 'perder': ('e', 'ie', 'perdre'), 'preferir': ('e', 'ie', 'préférer'), 'sentir': ('e', 'ie', 'sentir'),
 'merendar': ('e', 'ie', 'goûter'), 'poder': ('o', 'ue', 'pouvoir'), 'dormir': ('o', 'ue', 'dormir'), 'contar': ('o', 'ue', 'compter, raconter'),
 'volver': ('o', 'ue', 'revenir'), 'encontrar': ('o', 'ue', 'trouver'), 'almorzar': ('o', 'ue', 'déjeuner'), 'recordar': ('o', 'ue', 'se souvenir'),
 'volar': ('o', 'ue', 'voler'), 'jugar': ('u', 'ue', 'jouer'), 'pedir': ('e', 'i', 'demander (quelque chose)'),
 'repetir': ('e', 'i', 'répéter'), 'vestir': ('e', 'i', 'habiller'), 'servir': ('e', 'i', 'servir')}
IRREGULAR = {
 'ser': ('soy eres es somos sois son', 'être'), 'estar': ('estoy estás está estamos estáis están', 'être (lieu, état)'),
 'ir': ('voy vas va vamos vais van', 'aller'), 'tener': ('tengo tienes tiene tenemos tenéis tienen', 'avoir'),
 'venir': ('vengo vienes viene venimos venís vienen', 'venir'), 'hacer': ('hago haces hace hacemos hacéis hacen', 'faire'),
 'poner': ('pongo pones pone ponemos ponéis ponen', 'mettre'), 'salir': ('salgo sales sale salimos salís salen', 'sortir'),
 'traer': ('traigo traes trae traemos traéis traen', 'apporter'), 'decir': ('digo dices dice decimos decís dicen', 'dire'),
 'oír': ('oigo oyes oye oímos oís oyen', 'entendre'), 'ver': ('veo ves ve vemos veis ven', 'voir'),
 'dar': ('doy das da damos dais dan', 'donner'), 'saber': ('sé sabes sabe sabemos sabéis saben', 'savoir'),
 'conocer': ('conozco conoces conoce conocemos conocéis conocen', 'connaître')}
REFLEXIVE = pairs('levantarse=se lever ; llamarse=s\'appeler ; ducharse=se doucher ; lavarse=se laver ; peinarse=se coiffer ; acostarse=se coucher ; despertarse=se réveiller ; vestirse=s\'habiller ; sentarse=s\'asseoir')
CLITICS = ['me', 'te', 'se', 'nos', 'os', 'se']


def regular(inf):
    return [inf[:-2] + e for e in ENDINGS[inf[-2:]]]


def stem(inf, v, d):
    out = regular(inf)
    i = inf[:-2].rfind(v)
    for p in (0, 1, 2, 5):
        out[p] = out[p][:i] + d + out[p][i + 1:]
    return out


def forms(inf):
    if inf in IRREGULAR:
        return IRREGULAR[inf][0].split()
    if inf in STEM:
        return stem(inf, STEM[inf][0], STEM[inf][1])
    return regular(inf)


conj = []
verbs = [(i, s, 1) for i, s in REGULAR] + [(i, v[2], 2) for i, v in STEM.items()] + [(i, v[1], 2 if i in ('ser', 'estar', 'ir', 'tener', 'hacer') else 3) for i, v in IRREGULAR.items()]
for inf, sense, level in verbs:
    f = forms(inf)
    wrong_stem = []
    if inf in STEM:
        wrong_stem = regular(inf)
        v, d = STEM[inf][:2]
        k = inf[:-2].rfind(v)
        wrong_stem = wrong_stem + [x[:k] + d + x[k + 1:] for x in regular(inf)]
    for p, pron in enumerate(PRONOUNS):
        pool = [x for x in f if x != f[p]]
        bad = pieges(f[p], pool, 2 if wrong_stem else 3)
        if wrong_stem:
            bad.append(rnd.choice([x for x in wrong_stem if x != f[p] and x not in bad and x not in f]))
        note = {'e': 'e → ', 'o': 'o → ', 'u': 'u → '}
        why = '%s (%s) : %s.' % (inf, sense, ', '.join(f))
        conj.append((level, '%s ___ (%s)' % (pron, inf), f[p], bad, why))
for inf, sense in REFLEXIVE:
    base = inf[:-2]
    f = stem(base, 'o', 'ue') if base == 'acostar' else stem(base, 'e', 'ie') if base in ('despertar', 'sentar') else stem(base, 'e', 'i') if base == 'vestir' else regular(base)
    full = [CLITICS[p] + ' ' + f[p] for p in range(6)]
    for p, pron in enumerate(PRONOUNS):
        bad = [CLITICS[(p + 1) % 6] + ' ' + f[p]] + pieges(full[p], full, 2)
        bad = list(dict.fromkeys(x for x in bad if x != full[p]))
        while len(bad) < 3:
            x = CLITICS[rnd.randrange(6)] + ' ' + f[(p + 2) % 6]
            if x != full[p] and x not in bad:
                bad.append(x)
        conj.append((2, '%s ___ (%s)' % (pron, inf), full[p], bad, '%s (%s) : %s.' % (inf, sense, ', '.join(full))))
for inf, sense, level in verbs:
    other = [i for i, _, _ in verbs if i != inf]
    conj.append((level, '¿Cuál es el infinitivo de « %s » ?' % forms(inf)[1], inf, pieges(inf, other), '%s : %s.' % (inf, sense)))


def gerund(inf):
    special = {'leer': 'leyendo', 'creer': 'creyendo', 'traer': 'trayendo', 'oír': 'oyendo', 'ir': 'yendo', 'dormir': 'durmiendo',
               'pedir': 'pidiendo', 'repetir': 'repitiendo', 'vestir': 'vistiendo', 'servir': 'sirviendo', 'sentir': 'sintiendo',
               'preferir': 'prefiriendo', 'decir': 'diciendo', 'venir': 'viniendo', 'poder': 'pudiendo'}
    return special.get(inf, inf[:-2] + ('ando' if inf.endswith('ar') else 'iendo'))


for inf, sense in REGULAR[:24] + [('dormir', 'dormir'), ('leer', 'lire'), ('pedir', 'demander'), ('hacer', 'faire'), ('poner', 'mettre'), ('decir', 'dire')]:
    good = gerund(inf)
    base = inf[:-2]
    wrong = [base + 'ando', base + 'iendo', base + 'endo', inf + 'ndo', base + 'ado', base + 'yendo']
    conj.append((3 if inf in ('dormir', 'leer', 'pedir', 'decir') else 2, 'Estoy ___ (%s)' % inf, good, pieges(good, wrong), 'Gérondif de %s : %s.' % (inf, good)))

# ---------- Grammaire ----------
gram = []
NOUNS = 'libro=m ; mesa=f ; silla=f ; cuaderno=m ; mochila=f ; bolígrafo=m ; lápiz=m ; goma=f ; regla=f ; casa=f ; puerta=f ; ventana=f ; cama=f ; armario=m ; perro=m ; gato=m ; flor=f ; árbol=m ; coche=m ; tren=m ; ciudad=f ; calle=f ; día=m ; mano=f ; mapa=m ; foto=f ; moto=f ; problema=m ; idioma=m ; canción=f ; lección=f ; hospital=m ; reloj=m ; leche=f ; nube=f ; puente=m ; pared=f ; color=m ; verdad=f ; mes=m'
for noun, g in pairs(NOUNS):
    el, un = ('el', 'un') if g == 'm' else ('la', 'una')
    hard = 3 if noun in ('día', 'mano', 'mapa', 'foto', 'moto', 'problema', 'idioma', 'leche', 'nube', 'puente', 'pared', 'flor', 'ciudad', 'calle') else 1
    gram.append((hard, '___ %s (article défini)' % noun, el, [x for x in ('el', 'la', 'los', 'las') if x != el], '%s %s.' % (el, noun)))
    gram.append((hard, '___ %s (article indéfini)' % noun, un, [x for x in ('un', 'una', 'unos', 'unas') if x != un], '%s %s.' % (un, noun)))
PLURALS = 'libro=libros ; mesa=mesas ; profesor=profesores ; ciudad=ciudades ; papel=papeles ; color=colores ; árbol=árboles ; flor=flores ; reloj=relojes ; hotel=hoteles ; lápiz=lápices ; pez=peces ; luz=luces ; feliz=felices ; canción=canciones ; lección=lecciones ; autobús=autobuses ; francés=franceses ; inglés=ingleses ; joven=jóvenes ; examen=exámenes ; café=cafés ; sofá=sofás ; mes=meses ; pared=paredes ; animal=animales ; actor=actores ; rey=reyes ; ley=leyes ; lunes=lunes ; cumpleaños=cumpleaños ; azul=azules ; marrón=marrones ; alemán=alemanes ; ratón=ratones'
for one, many in pairs(PLURALS):
    plain = one.replace('á', 'a').replace('é', 'e').replace('í', 'i').replace('ó', 'o').replace('ú', 'u')
    wrong = [one + 's', one + 'es', one, plain + 'es', plain + 's', one[:-1] + 'ces', one + 'x']
    easy = one in ('libro', 'mesa', 'café', 'sofá')
    gram.append((1 if easy else 2 if many == one + 'es' else 3, 'Plural de « %s »' % one, many, pieges(many, wrong), '%s → %s.' % (one, many)))
FEMS = 'niño=niña ; alumno=alumna ; profesor=profesora ; español=española ; francés=francesa ; inglés=inglesa ; alemán=alemana ; mexicano=mexicana ; argentino=argentina ; chileno=chilena ; pequeño=pequeña ; alto=alta ; simpático=simpática ; trabajador=trabajadora ; hablador=habladora ; andaluz=andaluza ; japonés=japonesa ; italiano=italiana ; portugués=portuguesa ; doctor=doctora ; rubio=rubia ; tímido=tímida ; inteligente=inteligente ; alegre=alegre ; joven=joven ; azul=azul ; feliz=feliz ; belga=belga ; canadiense=canadiense ; estudiante=estudiante ; optimista=optimista ; verde=verde'
for m, f in pairs(FEMS):
    plain = m.replace('á', 'a').replace('é', 'e').replace('í', 'i').replace('ó', 'o').replace('é', 'e')
    wrong = [m, m + 'a', plain + 'a', m[:-1] + 'a', m + 'e', m[:-1] + 'e', m + 's', m + 'ta']
    gram.append((1 if m.endswith('o') else 2 if m != f else 3, 'Femenino de « %s »' % m, f, pieges(f, [x for x in wrong if x != f]), 'Féminin de %s : %s.' % (m, f)))
for pron, good, level in (('yo', 'me', 1), ('tú', 'te', 1), ('él', 'le', 2), ('ella', 'le', 2), ('nosotros', 'nos', 2), ('vosotros', 'os', 3), ('ellos', 'les', 3)):
    prep = {'yo': 'mí', 'tú': 'ti'}.get(pron, pron)
    for thing, plural in (('el chocolate', False), ('los perros', True), ('la música', False), ('las matemáticas', True), ('bailar', False), ('los videojuegos', True)):
        verb = 'gustan' if plural else 'gusta'
        ans = good + ' ' + verb
        wrong = [good + ' ' + ('gusta' if plural else 'gustan'), good + ' gusto'] + ['%s %s' % (c, verb) for c in ('me', 'te', 'le', 'nos', 'os', 'les') if c != good]
        gram.append((level, 'A %s ___ %s.' % (prep, thing), ans, [wrong[0]] + pieges(ans, wrong[1:], 2), 'Gustar s\'accorde avec ce qui plaît : %s.' % ans))
for group, items in (('ser', 'francés ; profesor ; de Madrid ; muy alto ; mi mejor amigo ; médico ; simpático ; las tres ; lunes'),
                     ('estar', 'en el instituto ; cansado ; en Sevilla ; muy contento hoy ; enfermo ; a la derecha del cine ; comiendo ; enfadado conmigo ; lejos de aquí ; sentado en la silla')):
    for it in items.split(' ; '):
        is_ser = group == 'ser'
        subject, good = (('Son', 'Son') if it == 'las tres' else ('Hoy', 'es') if it == 'lunes' else ('Él', 'es' if is_ser else 'está'))
        if it == 'las tres':
            gram.append((2, '___ las tres.', 'Son', ['Están', 'Es', 'Hay'], 'L\'heure se dit avec ser.'))
            continue
        gram.append((2, '%s ___ %s.' % (subject, it), good, (['está', 'hay', 'tiene'] if is_ser else ['es', 'hay', 'tiene']), '%s : %s.' % (group, 'identité, profession, origine, date' if is_ser else 'lieu, état, action en cours')))
for thing in ('un parque', 'dos cines', 'muchos alumnos', 'una piscina', 'tres camas', 'un problema', 'mucha gente', 'varias tiendas'):
    gram.append((1, 'En mi barrio ___ %s.' % thing, 'hay', ['está', 'son', 'es'], 'Hay : il y a.'))
POSS = (('(yo)', 'libro', 'mi', 'mis'), ('(tú)', 'casa', 'tu', 'tus'), ('(él)', 'perro', 'su', 'sus'), ('(ellos)', 'clase', 'su', 'sus'))
for who, noun, one, many in POSS:
    gram.append((1, '___ %s %s' % (noun, who), one, pieges(one, ['mi', 'tu', 'su', 'mis', 'tus', 'sus']), 'Possessif : %s.' % one))
    gram.append((2, '___ %ss %s' % (noun, who), many, pieges(many, ['mi', 'tu', 'su', 'mis', 'tus', 'sus']), 'Possessif pluriel : %s.' % many))
for noun, g, plural in (('libro', 'm', False), ('casa', 'f', False), ('zapatos', 'm', True), ('flores', 'f', True), ('lápiz', 'm', False), ('gafas', 'f', True)):
    for adv, series in (('aquí', ('este', 'esta', 'estos', 'estas')), ('allí, lejos', ('aquel', 'aquella', 'aquellos', 'aquellas'))):
        good = series[(2 if plural else 0) + (g == 'f')]
        gram.append((2 if adv == 'aquí' else 3, '___ %s (%s)' % (noun, adv), good, [x for x in series if x != good], 'Démonstratif : %s %s.' % (good, noun)))
for q, a, level in (('Me llamo Pablo.', '¿Cómo te llamas?', 1), ('Tengo doce años.', '¿Cuántos años tienes?', 1), ('Soy de Francia.', '¿De dónde eres?', 1), ('Vivo en Lyon.', '¿Dónde vives?', 1), ('Estoy muy bien, gracias.', '¿Cómo estás?', 1), ('Mi cumpleaños es en mayo.', '¿Cuándo es tu cumpleaños?', 2), ('Son las cinco.', '¿Qué hora es?', 2), ('Cuesta diez euros.', '¿Cuánto cuesta?', 2), ('Es mi hermana.', '¿Quién es?', 2), ('Porque me gusta.', '¿Por qué estudias español?', 2), ('Voy al cine.', '¿Adónde vas?', 2), ('Hace calor.', '¿Qué tiempo hace?', 2), ('Somos cuatro en mi familia.', '¿Cuántos sois en tu familia?', 3), ('Prefiero el azul.', '¿Qué color prefieres?', 2), ('Hoy es martes.', '¿Qué día es hoy?', 2)):
    others = ['¿Cómo te llamas?', '¿Cuántos años tienes?', '¿De dónde eres?', '¿Dónde vives?', '¿Cómo estás?', '¿Cuándo es tu cumpleaños?', '¿Qué hora es?', '¿Cuánto cuesta?', '¿Quién es?', '¿Adónde vas?', '¿Qué tiempo hace?', '¿Qué día es hoy?']
    gram.append((level, '¿Qué pregunta corresponde a « %s » ?' % q, a, pieges(a, others), '%s → %s' % (a, q)))
for sentence, good, bad, why in (
    ('Voy ___ colegio.', 'al', 'a el / del / en el', 'a + el = al'), ('Vengo ___ cine.', 'del', 'de el / al / de la', 'de + el = del'),
    ('Voy ___ la playa.', 'a', 'al / en / de', 'mouvement : a'), ('Los libros están ___ la mochila.', 'en', 'a / por / al', 'lieu : en'),
    ('Voy al instituto ___ autobús.', 'en', 'a / por / de', 'moyen de transport : en'), ('Voy al instituto ___ pie.', 'a', 'en / por / de', 'a pie'),
    ('Es la casa ___ mi tío.', 'de', 'a / en / por', 'possession : de'), ('El regalo es ___ ti.', 'para', 'por / a / de', 'destination : para'),
    ('Juego al tenis ___ la tarde.', 'por', 'en / a / de', 'por la tarde'), ('Como ___ las dos.', 'a', 'en / por / de', 'heure : a'),
    ('Mi cumpleaños es ___ junio.', 'en', 'a / de / por', 'mois : en'), ('Voy al cine ___ mis amigos.', 'con', 'de / por / a', 'con : avec'),
    ('Café ___ leche.', 'con', 'de / a / por', 'con leche'), ('Un vaso ___ agua.', 'de', 'con / a / por', 'de : contenu'),
    ('Veo ___ mi abuela.', 'a', 'de / en / por', 'complément de personne : a'), ('Trabajo ___ lunes a viernes.', 'de', 'en / por / con', 'de… a…')):
    gram.append((2, sentence, good, bad.split(' / '), why + '.'))
for sentence, good, bad, why in (
    ('Me gusta el fútbol. A mí ___.', 'también', ['tampoco', 'nunca', 'nada'], 'también : aussi'), ('No me gusta. A mí ___.', 'tampoco', ['también', 'siempre', 'nada más'], 'tampoco : non plus'),
    ('No como ___.', 'nada', ['nadie', 'algo', 'alguien'], 'nada : rien'), ('No viene ___.', 'nadie', ['nada', 'alguien', 'algo'], 'nadie : personne'),
    ('Es ___ simpático.', 'muy', ['mucho', 'muchos', 'mucha'], 'muy devant un adjectif'), ('Tengo ___ deberes.', 'muchos', ['muy', 'mucho', 'muchas'], 'mucho s\'accorde avec le nom'),
    ('Hace ___ frío.', 'mucho', ['muy', 'mucha', 'muchos'], 'mucho frío'), ('Tengo ___ hambre.', 'mucha', ['mucho', 'muy', 'muchas'], 'hambre est féminin'),
    ('Ana es más alta ___ Luis.', 'que', ['como', 'de', 'a'], 'más… que'), ('Pablo es tan alto ___ yo.', 'como', ['que', 'de', 'más'], 'tan… como'),
    ('Es ___ chico. (bueno)', 'un buen', ['un bueno', 'una buena', 'un bien'], 'bueno devient buen devant un nom masculin'), ('El ___ piso. (primero)', 'primer', ['primero', 'primera', 'primeros'], 'primero devient primer')):
    gram.append((3, sentence, good, bad, why + '.'))

# ---------- Culture ----------
cult = []
PAYS = 'España=Madrid ; México=Ciudad de México ; Guatemala=Ciudad de Guatemala ; Honduras=Tegucigalpa ; El Salvador=San Salvador ; Nicaragua=Managua ; Costa Rica=San José ; Panamá=Ciudad de Panamá ; Cuba=La Habana ; República Dominicana=Santo Domingo ; Colombia=Bogotá ; Venezuela=Caracas ; Ecuador=Quito ; Perú=Lima ; Bolivia=Sucre ; Chile=Santiago ; Argentina=Buenos Aires ; Uruguay=Montevideo ; Paraguay=Asunción ; Puerto Rico=San Juan'
pays = pairs(PAYS)
for p, c in pays:
    level = 1 if p in ('España', 'México', 'Argentina', 'Perú', 'Cuba') else 2 if p in ('Colombia', 'Chile', 'Venezuela', 'Ecuador') else 3
    extra = ' La Paz est le siège du gouvernement.' if p == 'Bolivia' else ''
    cult.append((level, '¿Cuál es la capital de %s?' % p, c, pieges(c, [x for _, x in pays if x != 'Ciudad de ' + p] + ([] if p != 'Bolivia' else [])), '%s : %s.%s' % (p, c, extra)))
    if p in c:
        continue  # la capitale donne la réponse
    cult.append((level, '¿De qué país es capital %s?' % c, p, pieges(p, [x for x, _ in pays]), '%s est la capitale de : %s.' % (c, p)))
for p, m, level in (('México', 'el peso', 1), ('Argentina', 'el peso', 2), ('España', 'el euro', 1), ('Perú', 'el sol', 3), ('Guatemala', 'el quetzal', 3), ('Venezuela', 'el bolívar', 3), ('Costa Rica', 'el colón', 3), ('Paraguay', 'el guaraní', 3), ('Honduras', 'el lempira', 3), ('Nicaragua', 'el córdoba', 3)):
    cult.append((level, '¿Cuál es la moneda de %s?' % p, m, pieges(m, ['el peso', 'el euro', 'el sol', 'el quetzal', 'el bolívar', 'el colón', 'el guaraní', 'el lempira', 'el córdoba', 'el franco']), '%s : %s.' % (p, m)))
REGIONS = 'Andalucía=Sevilla ; Cataluña=Barcelona ; Galicia=Santiago de Compostela ; Aragón=Zaragoza ; Asturias=Oviedo ; Cantabria=Santander ; La Rioja=Logroño ; Navarra=Pamplona ; el País Vasco=Vitoria ; Extremadura=Mérida ; las Islas Baleares=Palma ; Castilla-La Mancha=Toledo'
regions = pairs(REGIONS)
for r, c in regions:
    cult.append((1 if r in ('Andalucía', 'Cataluña') else 3, '¿Cuál es la capital de %s?' % r, c, pieges(c, [x for _, x in regions] + ['Bilbao', 'Málaga', 'Granada']), '%s : %s.' % (r, c)))
# (question, réponse, pièges, niveau, explication)
FACTS = """¿Quién pintó « Las Meninas »?|Diego Velázquez|Francisco de Goya / Pablo Picasso / El Greco|2
¿Quién pintó « El tres de mayo »?|Francisco de Goya|Diego Velázquez / Salvador Dalí / Joan Miró|3
¿Quién pintó relojes blandos en « La persistencia de la memoria »?|Salvador Dalí|Pablo Picasso / Joan Miró / Diego Rivera|2
¿Quién es famoso por pintar personas muy gordas?|Fernando Botero|Diego Rivera / Salvador Dalí / Joaquín Sorolla|2
¿Quién pintó grandes murales sobre la historia de México?|Diego Rivera|Fernando Botero / Joan Miró / Antoni Gaudí|2
¿Dónde está el museo del Prado?|en Madrid|en Barcelona / en Sevilla / en Bilbao|1
¿En qué ciudad está el museo Guggenheim de España?|Bilbao|Madrid / Valencia / Málaga|3
¿En qué ciudad nació Picasso?|Málaga|Madrid / Barcelona / Sevilla|2
¿Qué parque de Barcelona diseñó Gaudí?|el parque Güell|el parque del Retiro / el parque de María Luisa / el parque de Chapultepec|2
¿Dónde está la Alhambra?|en Granada|en Córdoba / en Toledo / en Sevilla|2
¿Dónde está la Mezquita-Catedral más famosa de España?|en Córdoba|en Granada / en Burgos / en Valencia|3
¿Dónde está la Giralda?|en Sevilla|en Madrid / en Barcelona / en Salamanca|2
¿Dónde está el acueducto romano más famoso de España?|en Segovia|en Toledo / en Cádiz / en Bilbao|3
¿Dónde está la Puerta del Sol?|en Madrid|en Sevilla / en Lima / en Valencia|2
¿Cuál es la montaña más alta de España?|el Teide|el Mulhacén / el Aneto / el Aconcagua|3
¿Dónde está el Teide?|en las Islas Canarias|en las Islas Baleares / en los Pirineos / en Andalucía|3
¿Qué cordillera separa España de Francia?|los Pirineos|los Andes / los Alpes / Sierra Nevada|1
¿Qué cordillera recorre América del Sur?|los Andes|los Pirineos / las Montañas Rocosas / los Alpes|1
¿Cuál de estos ríos pasa por Sevilla?|el Guadalquivir|el Ebro / el Tajo / el Duero|3
¿Cuál es el gran río de Sudamérica?|el Amazonas|el Ebro / el Nilo / el Misisipi|2
¿Qué río separa México de Estados Unidos?|el río Bravo|el Amazonas / el Orinoco / el Paraná|2
¿En qué país están las islas Galápagos?|Ecuador|Perú / Chile / España|2
¿Qué animal gigante vive en las islas Galápagos?|la tortuga|el elefante / el oso / el lobo|1
¿Qué animal de los Andes da lana y a veces escupe?|la llama|el quetzal / el jaguar / el perezoso|1
¿Qué ave grande es un símbolo de los Andes?|el cóndor|el quetzal / el tucán / el loro|2
¿Qué anfibio es típico de México?|el ajolote|el perezoso / la llama / el cóndor|3
¿Qué animal aparece en la bandera de México?|un águila|un león / un cóndor / un toro|2
¿De qué colores es la bandera de España?|rojo y amarillo|rojo, blanco y verde / azul y blanco / amarillo, azul y rojo|1
¿De qué colores es la bandera de México?|verde, blanco y rojo|rojo y amarillo / azul y blanco / negro, rojo y amarillo|1
¿De qué colores es la bandera de Argentina?|azul celeste y blanco|rojo y blanco / verde y blanco / rojo y amarillo|2
¿Qué plato español lleva arroz y es típico de Valencia?|la paella|la tortilla / el gazpacho / el ceviche|1
¿Qué es el gazpacho?|una sopa fría de tomate|un postre de leche / un pan dulce / un guiso de carne|2
¿Con qué se hace la tortilla española?|huevos y patatas|harina de maíz / arroz y marisco / carne y queso|1
¿Con qué se hace la tortilla mexicana?|maíz|patatas / huevos / arroz|2
¿Con qué se hace el guacamole?|aguacate|tomate / maíz / plátano|1
¿Qué dulce se come en España en Navidad?|el turrón|los tacos / las fajitas / el gazpacho|2
¿De qué país es típico el ceviche?|Perú|España / Cuba / Uruguay|3
¿De qué país son típicas las arepas?|Venezuela y Colombia|España y Portugal / Chile y Uruguay / México y Guatemala|3
¿Qué bebida caliente se toma con los churros?|chocolate|gazpacho / horchata / limonada|1
¿Qué se celebra el 12 de octubre en España?|la Fiesta Nacional|la Navidad / las Fallas / el Día de Muertos|3
¿Qué fiesta de Buñol consiste en lanzarse tomates?|la Tomatina|las Fallas / San Fermín / la Feria de Abril|1
¿Qué animales corren por las calles en San Fermín?|toros|caballos / perros / llamas|1
¿Qué se quema en las Fallas?|grandes figuras|libros / árboles de Navidad / barcos|2
¿En qué ciudad se celebra la famosa Feria de Abril?|Sevilla|Valencia / Pamplona / Bilbao|2
¿Qué traen los Reyes Magos a los niños malos?|carbón|turrón / uvas / flores|2
¿Cuándo se celebra el Día de Muertos?|el 1 y 2 de noviembre|el 6 de enero / el 16 de septiembre / el 25 de diciembre|1
¿Qué flor naranja adorna los altares del Día de Muertos?|el cempasúchil|la rosa / el clavel / el girasol|3
¿Qué objeto se rompe con un palo en las fiestas mexicanas?|la piñata|la maraca / el sombrero / la castañuela|1
¿Qué músicos mexicanos llevan sombrero grande y traje?|los mariachis|los toreros / los gauchos / las tunas|1
¿Cómo se llama el vaquero de Argentina?|el gaucho|el torero / el mariachi / el hidalgo|2
¿Qué instrumento se usa en el flamenco?|la guitarra|la gaita / el arpa / el violín|1
¿De qué región española es típico el flamenco?|Andalucía|Galicia / Cataluña / Asturias|2
¿De qué región es típica la gaita?|Galicia|Andalucía / Valencia / Murcia|3
¿Qué civilización tenía su centro en Cuzco?|los incas|los mayas / los aztecas / los romanos|2
¿Quién conquistó el Imperio azteca?|Hernán Cortés|Francisco Pizarro / Cristóbal Colón / Simón Bolívar|2
¿Quién conquistó el Imperio inca?|Francisco Pizarro|Hernán Cortés / Cristóbal Colón / Magallanes|2
¿Quién fue Simón Bolívar?|un héroe de la independencia en Sudamérica|un pintor mexicano / un rey de España / un futbolista argentino|3
¿Quiénes reinaban en España cuando Colón llegó a América?|los Reyes Católicos|los Reyes Magos / Felipe VI y Letizia / Carlos III y Camila|2
¿Cómo se llamaban los barcos de Colón, además de la Santa María?|la Niña y la Pinta|la Rosa y la Estrella / la Ana y la Isabel / la Luna y la Sol|3
¿Qué personaje de Cervantes lucha contra molinos de viento?|don Quijote|Sancho Panza / el Cid / Zorro|1
¿Quién acompaña a don Quijote?|Sancho Panza|Lazarillo / el Cid / don Juan|1
¿Cómo se llama el caballo de don Quijote?|Rocinante|Babieca / Platero / Tornado|3
¿Quién escribió « Cien años de soledad »?|Gabriel García Márquez|Miguel de Cervantes / Pablo Neruda / Federico García Lorca|3
¿Quién fue Pablo Neruda?|un poeta chileno|un pintor español / un futbolista argentino / un cantante cubano|3
¿Quién es Mafalda?|un personaje de cómic argentino|una cantante española / una reina / una pintora mexicana|3
¿De qué país es el futbolista Lionel Messi?|Argentina|España / Uruguay / México|1
¿Qué deporte practica Carlos Alcaraz?|el tenis|el fútbol / el golf / el baloncesto|1
¿De qué país es la cantante Shakira?|Colombia|España / México / Cuba|2
¿Qué equipo de fútbol juega en el Camp Nou?|el Barça|el Real Madrid / el Sevilla / el Valencia|2
¿Cuántos países tienen el español como idioma oficial, aproximadamente?|unos veinte|unos cinco / unos cincuenta / unos cien|3
¿En qué país de África se habla español oficialmente?|Guinea Ecuatorial|Marruecos / Senegal / Angola|3
¿Qué país de América Central tiene un famoso canal?|Panamá|Costa Rica / Honduras / Nicaragua|2"""
for line in FACTS.split('\n'):
    q, a, w, level = line.split('|')
    cult.append((int(level), q, a, w.split(' / '), a[0].upper() + a[1:] + '.'))


def write(name, rows, seen):
    out = ['niveau\tquestion\tbonne_reponse\tpieges\texplication\tactif\ttexte']
    for level, q, good, bad, why in rows:
        if q in seen:
            continue
        bad = list(dict.fromkeys(bad))
        assert len(bad) == 3 and good not in bad, (q, good, bad)
        seen.add(q)
        out.append('\t'.join([str(level), q, good, ' / '.join(bad), why, 'oui', '']))
    open(os.path.join(DATA, name), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    print(name, len(out) - 1)


index = open(os.path.join(DATA, 'chapitres.tsv'), encoding='utf-8').read().splitlines()
index = [l for l in index if not l.startswith('gen-')]
for rubrique, anchor, rows in (('lexique', 'vocabulaire.html', lex), ('grammaire', 'espagnol.html#grammaire', gram), ('conjugaison', 'vocabulaire.html#verbes', conj), ('culture', 'espagnol.html#espagne', cult)):
    seen = set()
    for line in open(os.path.join(DATA, rubrique + '.tsv'), encoding='utf-8').read().splitlines()[1:]:
        seen.add(line.split('\t')[1])
    write('gen-%s.tsv' % rubrique, rows, seen)
    index.append('\t'.join(['gen-' + rubrique, rubrique, COURS + anchor, 'gen-%s.tsv' % rubrique, 'oui']))
open(os.path.join(DATA, 'chapitres.tsv'), 'w', encoding='utf-8').write('\n'.join(index) + '\n')


# ---------- Page « Vocabulaire et verbes » du site de cours : les listes ci-dessus ----------
def page_vocabulaire():
    site = os.path.join(os.path.dirname(os.path.dirname(DATA)), 'prepa-espagnol')
    model = open(os.path.join(site, 'espagnol.html'), encoding='utf-8').read()
    head = model[:model.index('<div class="layout">')].replace('<title>Espagnol 5e</title>', '<title>Vocabulaire et verbes</title>')
    head = head.replace('class="item on" href="espagnol.html"', 'class="item" href="espagnol.html"').replace('class="item" href="vocabulaire.html"', 'class="item on" href="vocabulaire.html"')

    def table(titles, rows):
        return ('<div class="tablewrap"><table><thead><tr>%s</tr></thead><tbody>' % ''.join('<th>%s</th>' % t for t in titles)
                + ''.join('<tr>%s</tr>' % ''.join('<td>%s</td>' % x for x in r) for r in rows) + '</tbody></table></div>\n')

    cards = [('t%d' % i, theme, table(['Espagnol', 'Français'], pairs(text))) for i, (theme, text) in enumerate(THEMES.items())]
    cards.append(('contraires', 'Contraires et synonymes', table(['Mot', 'Contraire'], CONTRAIRES) + table(['Mot', 'Synonyme'], SYNONYMES)))
    cards.append(('nombres', 'Les nombres', table(['Chiffre', 'Espagnol'], [(n, number(n)) for n in range(101)])))
    cards.append(('verbes', 'Les verbes au présent', table(['Verbe', 'Sens', 'yo, tú, él, nosotros, vosotros, ellos'],
                  [(inf, sense, ', '.join(forms(inf))) for inf, sense, _ in verbs])))
    side = ''.join('<a href="#%s">%s</a>\n' % (i, t) for i, t, _ in cards)
    body = ''.join('<section class="card" id="%s">\n<h2>%s</h2>\n%s</section>\n' % c for c in cards)
    with open(os.path.join(site, 'vocabulaire.html'), 'w', encoding='utf-8') as f:
        f.write(head + '<div class="layout">\n<aside class="side">\n' + side + '</aside>\n<main>\n<h1>Vocabulaire et verbes</h1>\n' + body + '</main>\n</div>\n</body>\n</html>\n')


page_vocabulaire()
