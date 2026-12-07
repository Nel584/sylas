from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak,
    KeepTogether, HRFlowable
)
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from reportlab.lib.colors import HexColor
from pathlib import Path

OUT = Path("output/pdf/diagnostic_et_suivi_entreprise_livraison.pdf")
OUT.parent.mkdir(parents=True, exist_ok=True)

NAVY = HexColor("#15324B")
BLUE = HexColor("#247BA0")
TEAL = HexColor("#2A9D8F")
ORANGE = HexColor("#F4A261")
PALE = HexColor("#EEF4F7")
LIGHT = HexColor("#F7F9FA")
INK = HexColor("#24323D")
MUTED = HexColor("#5B6B76")
RED = HexColor("#B94A48")
WHITE = colors.white

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(
    name="CoverTitle", parent=styles["Title"], fontName="Helvetica-Bold",
    fontSize=25, leading=30, textColor=NAVY, alignment=TA_LEFT,
    spaceAfter=8*mm
))
styles.add(ParagraphStyle(
    name="Subtitle2", parent=styles["Normal"], fontName="Helvetica",
    fontSize=11, leading=16, textColor=MUTED, spaceAfter=5*mm
))
styles.add(ParagraphStyle(
    name="H1x", parent=styles["Heading1"], fontName="Helvetica-Bold",
    fontSize=17, leading=21, textColor=NAVY, spaceBefore=2*mm, spaceAfter=4*mm
))
styles.add(ParagraphStyle(
    name="H2x", parent=styles["Heading2"], fontName="Helvetica-Bold",
    fontSize=11.5, leading=15, textColor=BLUE, spaceBefore=3*mm, spaceAfter=2*mm
))
styles.add(ParagraphStyle(
    name="Bodyx", parent=styles["BodyText"], fontName="Helvetica",
    fontSize=9.2, leading=13.2, textColor=INK, spaceAfter=2.2*mm
))
styles.add(ParagraphStyle(
    name="Smallx", parent=styles["BodyText"], fontName="Helvetica",
    fontSize=8, leading=10.5, textColor=MUTED
))
styles.add(ParagraphStyle(
    name="Cell", parent=styles["BodyText"], fontName="Helvetica",
    fontSize=8, leading=10.5, textColor=INK
))
styles.add(ParagraphStyle(
    name="CellHead", parent=styles["BodyText"], fontName="Helvetica-Bold",
    fontSize=8, leading=10, textColor=WHITE
))
styles.add(ParagraphStyle(
    name="KPI", parent=styles["BodyText"], fontName="Helvetica-Bold",
    fontSize=17, leading=20, textColor=NAVY, alignment=TA_CENTER
))
styles.add(ParagraphStyle(
    name="KPILabel", parent=styles["BodyText"], fontName="Helvetica",
    fontSize=7.5, leading=9, textColor=MUTED, alignment=TA_CENTER
))
styles.add(ParagraphStyle(
    name="Callout", parent=styles["BodyText"], fontName="Helvetica-Bold",
    fontSize=10, leading=14, textColor=NAVY
))

def P(text, style="Bodyx"):
    return Paragraph(text, styles[style])

def bullet(text):
    return P("&#8226;&nbsp; " + text)

def table(rows, widths, header=True, font=8):
    t = Table(rows, colWidths=widths, repeatRows=1 if header else 0, hAlign="LEFT")
    rules = [
        ("VALIGN", (0,0), (-1,-1), "TOP"),
        ("LEFTPADDING", (0,0), (-1,-1), 6),
        ("RIGHTPADDING", (0,0), (-1,-1), 6),
        ("TOPPADDING", (0,0), (-1,-1), 5),
        ("BOTTOMPADDING", (0,0), (-1,-1), 5),
        ("GRID", (0,0), (-1,-1), 0.35, HexColor("#D8E1E6")),
    ]
    if header:
        rules += [("BACKGROUND", (0,0), (-1,0), NAVY)]
    for r in range(1 if header else 0, len(rows)):
        if (r - (1 if header else 0)) % 2 == 1:
            rules.append(("BACKGROUND", (0,r), (-1,r), LIGHT))
    t.setStyle(TableStyle(rules))
    return t

def footer(canvas, doc):
    canvas.saveState()
    w, h = A4
    canvas.setStrokeColor(HexColor("#D8E1E6"))
    canvas.setLineWidth(0.5)
    canvas.line(18*mm, 15*mm, w-18*mm, 15*mm)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(MUTED)
    canvas.drawString(18*mm, 10*mm, "Diagnostic et suivi d'une entreprise de livraisons")
    canvas.drawRightString(w-18*mm, 10*mm, f"Page {doc.page}")
    canvas.restoreState()

doc = SimpleDocTemplate(
    str(OUT), pagesize=A4,
    rightMargin=18*mm, leftMargin=18*mm,
    topMargin=17*mm, bottomMargin=22*mm,
    title="Diagnostic et suivi d'une entreprise de livraisons",
    author="",
)

story = []

# PAGE 1
story += [
    Spacer(1, 7*mm),
    P("DIAGNOSTIC ET SUIVI", "CoverTitle"),
    P("Entreprise de livraisons : comprendre un mois déficitaire et définir les besoins de l'espace admin", "Subtitle2"),
    HRFlowable(width="100%", thickness=2, color=ORANGE, spaceBefore=1*mm, spaceAfter=6*mm),
    P("<b>Objectif du document</b><br/>Partir d'un mois difficile vécu par une entreprise de livraisons, retracer les problèmes rencontrés, comprendre leur effet sur les clients, les livreurs et les finances, puis traduire ces besoins en fonctionnalités de suivi.", "Bodyx"),
    Spacer(1, 3*mm),
    P("Scénario fictif du mois", "H1x"),
    P("Nous sommes à la fin du mois. L'entreprise compte 8 livreurs et a reçu 420 commandes. Les résultats se sont dégradés : retards, pannes, réclamations, clients qui ne recommandent plus et dépenses supérieures aux recettes.", "Bodyx"),
]
kpis = [
    [P("420", "KPI"), P("394", "KPI"), P("34", "KPI"), P("550 000", "KPI")],
    [P("commandes reçues", "KPILabel"), P("livraisons terminées", "KPILabel"), P("livraisons en retard", "KPILabel"), P("perte du mois", "KPILabel")]
]
kt = Table(kpis, colWidths=[42*mm]*4, rowHeights=[14*mm, 11*mm])
kt.setStyle(TableStyle([
    ("BACKGROUND",(0,0),(-1,-1),PALE), ("BOX",(0,0),(-1,-1),0.6,HexColor("#D8E1E6")),
    ("INNERGRID",(0,0),(-1,-1),0.5,WHITE), ("VALIGN",(0,0),(-1,-1),"MIDDLE"),
    ("LEFTPADDING",(0,0),(-1,-1),4), ("RIGHTPADDING",(0,0),(-1,-1),4),
]))
story += [
    kt, Spacer(1, 3*mm),
    P("<b>Lecture des statuts :</b> 360 livraisons terminées à l'heure + 34 terminées en retard + 18 échouées + 8 annulées = 420 commandes. Les 34 retards font partie des 394 livraisons terminées.", "Smallx"),
    Spacer(1, 4*mm),
    P("Ce que révèle le mois", "H2x"),
    bullet("Le volume seul ne suffit pas : il faut savoir pourquoi les commandes ont été retardées, échouées ou annulées."),
    bullet("Une plainte ou une panne doit être reliée à la livraison, au livreur et au véhicule concernés."),
    bullet("Le bilan financier doit montrer recettes, dépenses, résultat et paiements encore dus."),
    P("<b>Les chiffres de ce scénario sont des exemples fictifs, à remplacer par les données réelles de l'entreprise.</b>", "Smallx"),
    PageBreak()
]

# PAGE 2
story += [
    P("1. Reconstituer les opérations du mois", "H1x"),
    P("Pour comprendre les retards, nous reprenons les 34 livraisons arrivées en retard et cherchons la cause enregistrée pour chacune.", "Bodyx"),
]
rows = [[P("Cause du retard", "CellHead"), P("Nombre", "CellHead"), P("Ce que l'entreprise doit vérifier", "CellHead")]]
data = [
    ("Panne de véhicule en cours de tournée", "13", "Véhicule, durée d'arrêt, coût de réparation, commandes affectées."),
    ("Tournée mal organisée ou adresse mal vérifiée", "9", "Ordre des arrêts, adresse confirmée, distance et heure de départ."),
    ("Circulation ou météo", "5", "Zone, plage horaire, marge prévue et information envoyée au client."),
    ("Absence ou remplacement tardif", "7", "Disponibilité du livreur, heure d'alerte et délai de réaffectation.")
]
for a,b,c in data:
    rows.append([P(a,"Cell"),P(b,"Cell"),P(c,"Cell")])
story += [table(rows,[50*mm,18*mm,100*mm]), Spacer(1,4*mm),
          P("Livraisons échouées et annulées", "H2x"),
          P("Parmi les 18 livraisons échouées : 7 adresses incorrectes ou clients injoignables, 5 problèmes de véhicule ou de disponibilité, 4 clients absents et 2 désaccords sur le prix. Les 8 annulations ont eu lieu avant la livraison : leur motif doit être enregistré séparément.", "Bodyx"),
          P("Chaque commande doit avoir une chronologie", "H2x"),
          bullet("Commande reçue et prix communiqué."),
          bullet("Adresse et coordonnées confirmées."),
          bullet("Livreur et véhicule attribués, avec heure prévue."),
          bullet("Départ, événements en route, arrivée et preuve de livraison."),
          bullet("Statut final, montant encaissé, note ou plainte éventuelle."),
          P("Lorsqu'un problème survient, l'incident est lié au numéro de commande. On note le type d'incident, son heure de début et de fin, les conséquences, le coût et la solution. On distingue les faits constatés des causes supposées.", "Bodyx"),
          P("Exemple de chaîne à retrouver", "H2x"),
]
chain = Table([
    [P("Événement", "CellHead"), P("Durée", "CellHead"), P("Effet opérationnel", "CellHead"), P("Effet client", "CellHead"), P("Coût", "CellHead")],
    [P("Panne déclarée", "Cell"), P("4 jours", "Cell"), P("Courses réaffectées", "Cell"), P("Retard et plainte", "Cell"), P("Réparation + trajet", "Cell")]
], colWidths=[34*mm,22*mm,39*mm,39*mm,34*mm])
chain.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),BLUE),("BACKGROUND",(0,1),(-1,1),PALE),("VALIGN",(0,0),(-1,-1),"MIDDLE"),("ALIGN",(0,0),(-1,-1),"CENTER"),("GRID",(0,0),(-1,-1),0.4,WHITE),("TOPPADDING",(0,0),(-1,-1),7),("BOTTOMPADDING",(0,0),(-1,-1),7)]))
story += [chain, PageBreak()]

# PAGE 3
story += [
    P("2. Clients, livreurs, véhicules et finances", "H1x"),
    P("Plaintes et départ des clients", "H2x"),
    P("Nous avons reçu 29 plaintes : 17 sur les retards, 6 sur des frais ou prix mal compris, 4 sur le comportement du livreur et 2 sur l'état du colis. Pour chaque plainte, l'espace admin doit conserver la commande concernée, le motif, la réponse donnée, le remboursement éventuel et le suivi du client.", "Bodyx"),
    P("Si un client régulier cesse de commander, on note le motif connu : retards répétés, frais inattendus, mauvaise expérience, absence de réponse ou autre. Le système doit permettre de voir si les mêmes causes reviennent chez plusieurs clients.", "Bodyx"),
    P("Disponibilité des livreurs et état des véhicules", "H2x"),
    P("Dans ce scénario, deux motos sont tombées en panne et ont été immobilisées 4 et 6 jours. Un livreur a été indisponible 5 jours pour raison de santé. Le suivi enregistre les dates d'indisponibilité, une catégorie générale, la durée et la date de retour. Pour la santé, il faut recueillir uniquement ce qui est utile à l'organisation du travail et limiter l'accès aux informations sensibles.", "Bodyx"),
    P("Pour chaque véhicule : entretien prévu, pannes, début et fin d'immobilisation, réparations, coût et livraisons perturbées. Cela permet de comparer le coût des réparations au coût d'un entretien préventif.", "Bodyx"),
    P("Évaluation et rémunération des livreurs", "H2x"),
    P("Une note basse ne suffit pas à conclure qu'un livreur est responsable. Il faut la rapprocher du nombre et du type de livraisons, des retards, des plaintes, des incidents de véhicule, des zones desservies et des commentaires clients. La rémunération doit aussi être mise en regard du nombre de courses, des distances, des primes et des dépenses supportées par le livreur.", "Bodyx"),
    P("Résultat financier du mois", "H2x"),
]
finrows = [[P("Élément", "CellHead"),P("Montant fictif", "CellHead"),P("Interprétation", "CellHead")],
           [P("Recettes du travail réalisé","Cell"),P("4 800 000","Cell"),P("Valeur facturée pour les livraisons réalisées.","Cell")],
           [P("Dépenses totales","Cell"),P("5 350 000","Cell"),P("Rémunérations, carburant, réparations, frais fixes, remboursements et autres coûts.","Cell")],
           [P("Résultat du mois","Cell"),P("-550 000","Cell"),P("Perte : recettes moins dépenses.","Cell")],
           [P("Montant encaissé","Cell"),P("4 100 000","Cell"),P("700 000 restent à recevoir ; c'est un problème de trésorerie en plus de la perte.","Cell")]]
story += [table(finrows,[46*mm,34*mm,98*mm]), Spacer(1,3*mm),
          P("<b>À retenir :</b> la perte mesure recettes moins dépenses. Le retard d'encaissement crée un manque de liquidités. Le tableau de bord doit montrer les deux séparément.", "Callout"),
          PageBreak()]

# PAGE 4
story += [
    P("3. Fonctionnalités à prévoir dans l'espace admin", "H1x"),
    P("Les fonctions ci-dessous découlent directement des problèmes rencontrés dans le scénario. Elles forment le périmètre de suivi à construire.", "Bodyx"),
]
features = [
    ("Tableau de bord mensuel", "Commandes reçues, livraisons à l'heure, retards, échecs, annulations, plaintes, recettes, dépenses, bénéfice ou perte et paiements dus. Comparaison avec le mois précédent."),
    ("Gestion des livraisons", "Fiche unique par commande, statuts, horaires prévus/réels, livreur, véhicule, prix annoncé, paiement, preuve de livraison et historique des événements."),
    ("Incidents et retards", "Déclaration de panne, accident, adresse incorrecte, retard, dispute, dommage ou autre problème ; durée, coût, conséquence et résolution."),
    ("Livreurs et employés", "Profil de travail, affectations, jours travaillés, indisponibilités, livraisons, retards, notes, plaintes, primes et rémunérations."),
    ("Véhicules", "Registre des motos/voitures, état, entretien, pannes, réparations, coût, durée d'immobilisation et courses affectées."),
    ("Clients et plaintes", "Motif, commande concernée, réponse, remboursement, récurrence des problèmes et clients qui ne recommandent plus."),
    ("Finances et tarification", "Recettes facturées et encaissées, sommes dues, dépenses par catégorie, coûts par course/zone, remboursements et frais fixes."),
    ("Actions correctives", "Décision, responsable, échéance et indicateur à contrôler lors du bilan suivant.")
]
frows = [[P("Fonction", "CellHead"),P("Ce que l'administrateur doit pouvoir faire", "CellHead")]]
for a,b in features:
    frows.append([P(a,"Cell"),P(b,"Cell")])
story += [table(frows,[43*mm,135*mm]), Spacer(1,3*mm),
          P("Le circuit de suivi", "H2x"),
          table([[P("1. Commande", "CellHead"), P("2. Livreur<br/>et véhicule", "CellHead"), P("3. Incident<br/>et client", "CellHead"), P("4. Recettes<br/>et coûts", "CellHead"), P("5. Résultat<br/>et action", "CellHead")]], [35*mm,35*mm,35*mm,35*mm,35*mm]),
          P("Bilan de fin de mois : questions à poser", "H2x"),
          bullet("Quelles sont les trois causes principales des retards, des échecs et des plaintes ?"),
          bullet("Quelles dépenses ont le plus augmenté, et à quels incidents ou livraisons sont-elles liées ?"),
          bullet("Quels clients ont réduit ou cessé leurs commandes, et quelle raison a été signalée ?"),
          bullet("Quels livreurs ou véhicules ont été indisponibles, pendant combien de temps et avec quel impact ?"),
          bullet("Quelle action sera menée, par qui, avant quelle date, et quel indicateur montrera si elle fonctionne ?"),
          Spacer(1,3*mm),
          P("Premières actions possibles pour le mois suivant", "H2x"),
          P("Contrôler les véhicules avant les tournées ; confirmer adresse et prix avant le départ ; revoir la tarification des zones déficitaires ; prévoir une procédure de remplacement ; recontacter les clients ayant déposé une plainte. Chaque action doit avoir un responsable et une date de vérification.", "Bodyx"),
          Spacer(1,3*mm),
          P("Principe directeur : une livraison doit pouvoir être suivie de sa création à son résultat financier. C'est ce lien qui transforme une liste de chiffres en explication et en décision.", "Callout")
]

doc.build(story, onFirstPage=footer, onLaterPages=footer)
print(OUT.resolve())
