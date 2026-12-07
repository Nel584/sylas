from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, HRFlowable, KeepTogether
from reportlab.lib.colors import HexColor
from pathlib import Path

OUT = Path("output/pdf/guide_detaille_suivi_entreprise_livraison.pdf")
OUT.parent.mkdir(parents=True, exist_ok=True)

NAVY=HexColor("#15324B"); BLUE=HexColor("#247BA0"); TEAL=HexColor("#2A9D8F")
ORANGE=HexColor("#F4A261"); PALE=HexColor("#EEF4F7"); LIGHT=HexColor("#F7F9FA")
INK=HexColor("#24323D"); MUTED=HexColor("#5B6B76"); RED=HexColor("#B94A48"); WHITE=colors.white

ss=getSampleStyleSheet()
ss.add(ParagraphStyle(name="Cover",parent=ss["Title"],fontName="Helvetica-Bold",fontSize=25,leading=30,textColor=NAVY,alignment=TA_LEFT,spaceAfter=6*mm))
ss.add(ParagraphStyle(name="Sub",parent=ss["Normal"],fontName="Helvetica",fontSize=11,leading=16,textColor=MUTED,spaceAfter=4*mm))
ss.add(ParagraphStyle(name="H1x",parent=ss["Heading1"],fontName="Helvetica-Bold",fontSize=17,leading=21,textColor=NAVY,spaceBefore=1*mm,spaceAfter=3*mm))
ss.add(ParagraphStyle(name="H2x",parent=ss["Heading2"],fontName="Helvetica-Bold",fontSize=11.5,leading=14.5,textColor=BLUE,spaceBefore=2.3*mm,spaceAfter=1.5*mm))
ss.add(ParagraphStyle(name="Bodyx",parent=ss["BodyText"],fontName="Helvetica",fontSize=8.7,leading=12.1,textColor=INK,spaceAfter=1.7*mm))
ss.add(ParagraphStyle(name="Smallx",parent=ss["BodyText"],fontName="Helvetica",fontSize=7.4,leading=9.5,textColor=MUTED,spaceAfter=1.2*mm))
ss.add(ParagraphStyle(name="Cell",parent=ss["BodyText"],fontName="Helvetica",fontSize=7.2,leading=9.2,textColor=INK))
ss.add(ParagraphStyle(name="CellHead",parent=ss["BodyText"],fontName="Helvetica-Bold",fontSize=7.4,leading=9,textColor=WHITE))
ss.add(ParagraphStyle(name="KPI",parent=ss["BodyText"],fontName="Helvetica-Bold",fontSize=15,leading=18,textColor=NAVY,alignment=TA_CENTER))
ss.add(ParagraphStyle(name="KPILabel",parent=ss["BodyText"],fontName="Helvetica",fontSize=7.1,leading=8.7,textColor=MUTED,alignment=TA_CENTER))
ss.add(ParagraphStyle(name="Callout",parent=ss["BodyText"],fontName="Helvetica-Bold",fontSize=9.2,leading=12.2,textColor=NAVY,spaceAfter=1.4*mm))

def P(t,s="Bodyx"): return Paragraph(t,ss[s])
def B(t): return P("&#8226;&nbsp; "+t)
def make_table(rows,widths,header=True):
    t=Table(rows,colWidths=widths,repeatRows=1 if header else 0,hAlign="LEFT")
    st=[("VALIGN",(0,0),(-1,-1),"TOP"),("LEFTPADDING",(0,0),(-1,-1),5),("RIGHTPADDING",(0,0),(-1,-1),5),("TOPPADDING",(0,0),(-1,-1),4),("BOTTOMPADDING",(0,0),(-1,-1),4),("GRID",(0,0),(-1,-1),0.35,HexColor("#D8E1E6"))]
    if header: st.append(("BACKGROUND",(0,0),(-1,0),NAVY))
    for r in range(1 if header else 0,len(rows)):
        if (r-(1 if header else 0))%2: st.append(("BACKGROUND",(0,r),(-1,r),LIGHT))
    t.setStyle(TableStyle(st)); return t
def rows_from(data): return [[P(x,"CellHead") for x in data[0]]]+[[P(x,"Cell") for x in row] for row in data[1:]]

def footer(c,doc):
    c.saveState(); w,h=A4
    c.setStrokeColor(HexColor("#D8E1E6")); c.setLineWidth(.5); c.line(18*mm,15*mm,w-18*mm,15*mm)
    c.setFont("Helvetica",7.2); c.setFillColor(MUTED)
    c.drawString(18*mm,10*mm,"Guide de suivi d'une entreprise de livraisons")
    c.drawRightString(w-18*mm,10*mm,f"Page {doc.page}"); c.restoreState()

doc=SimpleDocTemplate(str(OUT),pagesize=A4,rightMargin=18*mm,leftMargin=18*mm,topMargin=16*mm,bottomMargin=21*mm,title="Guide detaille de suivi d'une entreprise de livraisons",author="")
S=[]

# PAGE 1
S += [Spacer(1,5*mm),P("GUIDE DETAILLE DE SUIVI","Cover"),
      P("Entreprise de livraisons : suivre les opérations, comprendre les pertes et piloter le mois suivant","Sub"),
      HRFlowable(width="100%",thickness=2,color=ORANGE,spaceBefore=1*mm,spaceAfter=4*mm),
      P("<b>À quoi sert ce guide ?</b> Il transforme le problème de suivi en méthode de travail : quelles données saisir, comment relier une livraison à ses incidents et à ses coûts, quels indicateurs regarder et quelles fonctionnalités prévoir dans l'espace admin.","Bodyx"),
      P("Cas pratique fictif","H1x"),
      P("Nous jouons le rôle d'une entreprise de livraison à la fin d'un mois difficile. Elle compte 8 livreurs et a reçu 420 commandes. Plusieurs retards, pannes et plaintes ont augmenté les dépenses et détérioré la relation avec les clients.","Bodyx")]
k=Table([[P("420","KPI"),P("394","KPI"),P("34","KPI"),P("-550 000","KPI")],[P("commandes reçues","KPILabel"),P("livraisons terminées","KPILabel"),P("livraisons terminées en retard","KPILabel"),P("résultat du mois","KPILabel")]],colWidths=[42*mm]*4,rowHeights=[13*mm,10*mm])
k.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),PALE),("BOX",(0,0),(-1,-1),.6,HexColor("#D8E1E6")),("INNERGRID",(0,0),(-1,-1),.5,WHITE),("VALIGN",(0,0),(-1,-1),"MIDDLE")]))
S += [k,Spacer(1,2*mm),P("Répartition : 360 livraisons terminées à l'heure, 34 terminées en retard, 18 échouées et 8 annulées. Les 34 retards sont inclus dans les 394 livraisons terminées.","Smallx"),
      P("Résultat et trésorerie ne sont pas la même chose","H2x"),
      P("Dans le scénario, les recettes correspondant au travail réalisé sont de 4 800 000 FCFA et les dépenses de 5 350 000 FCFA : l'entreprise subit une perte de 550 000 FCFA. Sur les 4 800 000 facturés, seulement 4 100 000 sont encaissés : 700 000 restent à recevoir. La perte décrit la rentabilité ; les sommes non encaissées créent en plus une tension de trésorerie.","Bodyx"),
      P("<b>Important :</b> tous les volumes et montants de ce guide sont fictifs. Ils illustrent une méthode et ne constituent pas des données réelles de l'entreprise.","Callout"),
      P("Le principe directeur","H2x"),
      P("Chaque livraison doit pouvoir être suivie de sa création à son résultat financier. Le suivi relie une commande, un client, un livreur, un véhicule, les événements de route, le paiement et les dépenses. C'est ce lien qui permet de passer d'un constat à une cause vérifiable, puis à une décision.","Bodyx"),
      PageBreak()]

# PAGE 2
S += [P("1. Le cycle complet d'une livraison","H1x"),
      P("La même référence de commande doit suivre toutes les étapes. Éviter les listes séparées qui empêchent de relier une plainte ou une réparation à la livraison concernée.","Bodyx")]
S += [make_table(rows_from([
["Étape","Ce qui se passe","Informations à enregistrer"],
["1. Réception","Le client demande une course.","Référence, client, contacts, départ, destination, type de colis, prix annoncé, date/heure souhaitée."],
["2. Validation","L'entreprise confirme faisabilité, délai et tarif.","Prix accepté, mode de paiement prévu, informations manquantes, responsable de validation."],
["3. Affectation","Un livreur et un véhicule sont choisis.","Livreur, véhicule, heure d'affectation, heure prévue, zone et consignes."],
["4. Prise en charge","Le livreur récupère le colis.","Heure réelle, confirmation du colis, photo ou preuve si nécessaire."],
["5. En route","La livraison progresse ou rencontre un problème.","Événements horodatés, retard, panne, accident, appel client, nouvelle estimation."],
["6. Remise","Le destinataire reçoit ou refuse le colis.","Heure d'arrivée/remise, preuve, nom du réceptionnaire si utile, statut final."],
["7. Clôture","L'entreprise ferme la commande et vérifie les montants.","Montant facturé, encaissé ou dû, dépenses, plainte, note et action éventuelle."]
]),[27*mm,53*mm,98*mm]),Spacer(1,2*mm),
P("Statuts recommandés","H2x"),
B("<b>Reçue</b> : la demande est enregistrée, pas encore attribuée."),
B("<b>À confirmer</b> : le tarif, le créneau ou la disponibilité attend une validation."),
B("<b>Affectée</b> : un livreur et un véhicule sont rattachés à la commande."),
B("<b>En cours</b> : le colis est pris en charge ou le livreur est parti."),
B("<b>Livrée</b> : la remise est confirmée et l'heure réelle est enregistrée."),
B("<b>Échouée / annulée</b> : la commande n'a pas abouti ; la raison est obligatoire."),
P("Les règles de transition doivent empêcher une clôture sans statut final, et rendre visible qui a effectué le changement et à quelle heure.","Bodyx"),
P("Fiche minimale d'une commande","H2x"),
P("<b>Référence | client | téléphone | départ | destination | date/heure prévues | livreur | véhicule | prix annoncé | statut | heure réelle | paiement | coût direct | plainte/incident.</b>","Callout"),
PageBreak()]

# PAGE 3
S += [P("2. Retards, incidents et indisponibilités","H1x"),
P("Un incident est un événement lié à une ou plusieurs commandes. Il doit expliquer ce qui s'est passé sans confondre le fait observé et la cause supposée.","Bodyx"),
P("Fiche d'incident à remplir","H2x")]
S += [make_table(rows_from([
["Champ","Exemple ou règle"],
["Référence de commande","Une même panne peut affecter plusieurs commandes : rattacher l'incident à chacune."],
["Type","Panne, accident, circulation, météo, adresse, client absent, colis endommagé, conflit, autre."],
["Horodatage","Heure de début, heure de fin, durée d'interruption ; conserver l'heure prévue et réelle."],
["Description factuelle","Ex. « pneu crevé à 10 h 20, arrêt de 35 minutes ». Éviter les jugements personnels."],
["Conséquence","Retard, réaffectation, second trajet, annulation, remboursement ou aucun impact."],
["Coût","Réparation, carburant supplémentaire, remboursement, coût du trajet de remplacement."],
["Résolution","Qui a agi, quand, solution utilisée, client informé ou non."],
["Cause","Cause confirmée, cause probable ou inconnue ; ne pas présenter une supposition comme un fait."]
]),[42*mm,136*mm]),Spacer(1,2*mm),
P("Catégories utiles pour analyser les retards","H2x")]
S += [make_table(rows_from([
["Cause principale","Questions de suivi"],
["Véhicule","Quel véhicule ? Était-il entretenu ? Combien de temps immobilisé ? Quelles commandes touchées ?"],
["Organisation","La tournée était-elle faisable ? Adresse confirmée ? Affectation assez tôt ?"],
["Client / destinataire","Client joignable ? Adresse complète ? Créneau confirmé ?"],
["Externe","Circulation, pluie, fermeture de route ; quelle zone et quelle plage horaire ?"],
["Ressources humaines","Absence connue à temps ? Remplacement disponible ? Réaffectation combien de temps après ?"]
]),[39*mm,139*mm]),Spacer(1,2*mm),
P("Disponibilité d'un livreur","H2x"),
P("Enregistrer la période d'indisponibilité, une catégorie générale, la date de retour prévue puis réelle et les courses redistribuées. Pour une raison de santé, conserver seulement les informations nécessaires à l'organisation du travail ; l'espace admin courant n'a pas besoin du diagnostic médical détaillé.","Bodyx"),
P("Exemple : indisponible du 12 au 16, motif général « santé », retour le 17 ; 6 commandes réaffectées, 2 retardées. Cette donnée aide à planifier sans transformer l'outil de suivi en dossier médical.","Smallx"),
PageBreak()]

# PAGE 4
S += [P("3. Véhicules, clients et qualité de service","H1x"),
P("Le suivi doit permettre de comprendre comment une panne ou une mauvaise expérience affecte la livraison et la fidélité du client.","Bodyx"),
P("Registre d'un véhicule","H2x")]
S += [make_table(rows_from([
["Donnée","À suivre"],
["Identification","Code interne, type, modèle, immatriculation si nécessaire, livreur habituel ou équipe."],
["Disponibilité","Disponible, en tournée, en entretien, en panne ; dates et durée d'immobilisation."],
["Entretien","Date, intervention prévue, coût, prochaine échéance."],
["Panne / réparation","Date et lieu, symptôme, diagnostic, garage, coût, date de remise en service."],
["Impact opérationnel","Commandes affectées, retards, annulations, véhicule de remplacement."]
]),[38*mm,140*mm]),Spacer(1,2*mm),
P("Plaintes et perte de clients","H2x"),
P("Dans notre scénario, l'entreprise a reçu 29 plaintes : 17 pour retard, 6 pour prix ou frais mal compris, 4 pour le comportement du livreur et 2 pour l'état du colis. Une plainte doit être liée à sa commande et suivie jusqu'à sa résolution.","Bodyx"),
B("Motif normalisé + commentaire du client, date, personne ayant répondu et délai de réponse."),
B("Résultat : explication donnée, geste commercial, remboursement, nouvelle livraison ou plainte non résolue."),
B("Client régulier qui ne commande plus : motif communiqué, date du dernier achat et tentatives de suivi."),
B("Comparer les motifs de départ aux incidents pour repérer les causes répétées."),
P("Évaluer les livreurs avec contexte","H2x"),
P("Une note basse ne prouve pas à elle seule une faute du livreur. Examiner le nombre de livraisons, les zones, les retards attribuables, les pannes, les plaintes fondées et les retours positifs. Séparer ce qui dépend du livreur de ce qui dépend du prix, de l'adresse, de l'affectation ou du véhicule.","Bodyx"),
P("Indicateurs individuels utiles","H2x")]
S += [make_table(rows_from([
["Mesure","Interprétation"],
["Note moyenne et nombre d'avis","Afficher la moyenne avec le nombre d'avis ; ne pas masquer un échantillon faible."],
["Ponctualité attribuable","Ne compter que les retards pour lesquels une cause est documentée."],
["Livraisons terminées / échouées","Comparer les volumes et les motifs, pas seulement les totaux."],
["Incidents et plaintes","Afficher la catégorie et l'issue, sans classement automatique injuste."],
["Rémunération","Mettre en regard courses, distance, primes, retenues et dépenses supportées."]
]),[47*mm,131*mm]),
PageBreak()]

# PAGE 5
S += [P("4. Comprendre le bénéfice, la perte et la trésorerie","H1x"),
P("Le bilan doit séparer les montants facturés, encaissés, dépensés et encore dus. Sinon l'entreprise peut confondre activité rentable et argent disponible.","Bodyx"),
P("Compte de résultat simplifié du scénario","H2x")]
S += [make_table(rows_from([
["Élément","Montant fictif (FCFA)","Commentaire"],
["Recettes des livraisons réalisées","4 800 000","Montant facturé au titre du travail réalisé."],
["Rémunérations et commissions","1 650 000","Livreurs, primes et coûts liés aux courses."],
["Carburant et déplacements","1 450 000","À rapprocher des distances et des trajets supplémentaires."],
["Réparations et entretien","720 000","Réparations urgentes dans le scénario."],
["Échecs, retours et remboursements","280 000","Coûts attribuables aux courses non abouties ou aux gestes commerciaux."],
["Frais fixes","1 250 000","Loyer, téléphone, assurances, frais administratifs, autres charges."],
["Dépenses totales","5 350 000","Somme des catégories ci-dessus."],
["Résultat du mois","-550 000","Recettes moins dépenses : perte fictive."]
]),[56*mm,35*mm,87*mm]),Spacer(1,2*mm),
P("Suivi de trésorerie en parallèle","H2x"),
P("Montant facturé : 4 800 000 FCFA. Montant encaissé à la clôture : 4 100 000 FCFA. Reste à recevoir : 700 000 FCFA. La page finance doit montrer le client concerné, l'échéance, le dernier rappel et le statut de paiement. Une somme due n'est pas automatiquement une perte ; elle devient un risque de perte si elle n'est pas recouvrée.","Bodyx"),
P("Indicateurs et formules","H2x")]
S += [make_table(rows_from([
["Indicateur","Calcul","Scénario"],
["Livraisons terminées","À l'heure + en retard","360 + 34 = 394"],
["Taux de ponctualité","Terminées à l'heure / terminées","360 / 394 = 91,4 %"],
["Taux de retard","Terminées en retard / terminées","34 / 394 = 8,6 %"],
["Taux d'échec","Échouées / commandes reçues","18 / 420 = 4,3 %"],
["Taux d'annulation","Annulées / commandes reçues","8 / 420 = 1,9 %"],
["Taux de plainte","Commandes ayant une plainte / commandes livrées","29 / 394 = 7,4 % si les 29 plaintes concernent des livraisons terminées."],
["Marge nette","Recettes - dépenses","-550 000 FCFA"]
]),[39*mm,84*mm,55*mm]),
P("Toujours afficher le numérateur et le dénominateur. Un taux sans volume peut induire en erreur, par exemple une note moyenne basée sur deux avis.","Smallx"),
PageBreak()]

# PAGE 6
S += [P("5. Diagnostic du mois difficile","H1x"),
P("Nous reprenons les 34 retards et les 18 livraisons échouées. Le but est d'identifier des causes sur lesquelles l'entreprise peut agir.","Bodyx"),
P("Répartition des retards enregistrés","H2x")]
S += [make_table(rows_from([
["Cause consignée","Nombre","Lecture et vérification"],
["Panne de véhicule pendant la course","13","Vérifier véhicules, entretien, durée, réparations et commandes touchées."],
["Mauvaise organisation ou adresse mal vérifiée","9","Vérifier validation d'adresse, heure d'affectation et ordre de tournée."],
["Circulation ou météo","5","Comparer zones et horaires ; prévoir une marge et prévenir le client."],
["Absence ou remplacement tardif","7","Comparer heure de signalement, heure de remplacement et charge redistribuée."],
["Total","34","Les catégories doivent être exclusives pour que le total soit interprétable."]
]),[54*mm,18*mm,106*mm]),Spacer(1,2*mm),
P("Répartition des livraisons échouées","H2x"),
P("Sur les 18 échecs : 7 adresses incorrectes ou clients injoignables, 5 problèmes de véhicule ou de disponibilité, 4 clients absents et 2 désaccords sur le prix. Les 8 annulations sont séparées, car elles sont intervenues avant la livraison.","Bodyx"),
P("Ce que les données nous apprennent","H2x"),
B("Les pannes représentent la première cause déclarée des retards. Il faut examiner les 13 cas par véhicule et le coût total avant de décider d'un programme d'entretien."),
B("Les problèmes d'adresse et les clients injoignables reviennent dans les échecs et les retards. Une confirmation avant affectation pourrait réduire les trajets perdus."),
B("Les désaccords de prix sont peu nombreux dans ce mois fictif, mais les plaintes sur les frais montrent qu'il faut enregistrer le prix communiqué et son acceptation."),
B("L'absence et les remplacements tardifs indiquent un besoin de suivi des disponibilités et d'une procédure de réaffectation."),
B("Les réparations élevées et les courses non abouties sont des pistes de coûts, mais il faut relier chaque dépense à une facture et à un événement avant d'affirmer qu'elles causent toute la perte."),
P("Exemple de chaîne vérifiable","H2x"),
make_table(rows_from([
["Fait","Conséquence","Coût à retrouver","Action à tester"],
["Moto immobilisée 4 jours","Courses réaffectées ; une course retardée","Facture garage, carburant du remplacement, remboursement éventuel","Contrôle pré-départ et suivi d'entretien."]
]),[39*mm,48*mm,50*mm,41*mm]),
P("Un chiffre de suivi indique où enquêter ; la chronologie et les justificatifs permettent de confirmer la cause.","Callout"),
PageBreak()]

# PAGE 7
S += [P("6. Ce que l'espace admin doit permettre","H1x"),
P("L'espace admin doit donner une vue d'ensemble et permettre de descendre jusqu'à la fiche d'une livraison. Chaque indicateur doit pouvoir être expliqué par des données consultables.","Bodyx")]
S += [make_table(rows_from([
["Espace","Contenu et actions"],
["Tableau de bord mensuel","Commandes reçues, ponctualité, échecs, annulations, plaintes, dépenses, recettes, perte/bénéfice, encaissements et impayés. Comparaison aux mois précédents."],
["Gestion des livraisons","Recherche par référence, client, livreur, zone, période et statut ; historique ; horaires prévus/réels ; prix et paiements."],
["Livreurs affectés","Livreur associé à chaque commande, coordonnées professionnelles disponibles, zone, courses en cours/terminées, notes et plaintes contextualisées."],
["Incidents","Type, description, date/heure, durée, commandes touchées, coût, cause confirmée ou supposée, résolution."],
["Livreurs et disponibilités","Jours travaillés et indisponibles, motif général, durée, retour prévu/réel, réaffectations ; accès limité aux données sensibles."],
["Véhicules","État, entretiens, pannes, réparations, jours d'immobilisation, coût et livraisons affectées."],
["Clients et plaintes","Motif, réponse, délai de résolution, remboursement, retours et motif connu de départ."],
["Finances et rapports","Recettes, dépenses par catégorie, facture, encaissement, sommes dues, coût et marge par course/zone."],
["Actions correctives","Action, responsable, date limite, indicateur de réussite et état d'avancement."]
]),[44*mm,134*mm]),Spacer(1,2*mm),
P("Fonctions transversales","H2x"),
B("Filtres de période : jour, semaine, mois, période personnalisée."),
B("Recherche : commande, client, livreur, véhicule, quartier ou référence de paiement."),
B("Historique horodaté des changements de statut et de leur auteur."),
B("Export mensuel des commandes, incidents et finances pour vérification."),
B("Droits d'accès : chaque rôle ne voit que les informations nécessaires à son travail."),
P("Données reliées entre elles","H2x"),
P("<b>Commande</b> liée au <b>client</b>, au <b>livreur</b>, au <b>véhicule</b>, aux <b>événements</b>, aux <b>plaintes</b> et aux <b>transactions/dépenses</b>. Chaque élément possède son identifiant et sa date. Les montants facturés ne doivent pas être présentés comme des montants encaissés.","Callout"),
PageBreak()]

# PAGE 8
S += [P("7. Routine de suivi et plan d'amélioration","H1x"),
P("Le suivi ne se fait pas seulement à la fin du mois. Une petite vérification quotidienne évite de découvrir les incidents trop tard.","Bodyx"),
P("Routine quotidienne","H2x")]
S += [make_table(rows_from([
["Moment","Contrôle"],
["Début de journée","Présences et disponibilités ; état des véhicules ; livraisons du jour ; adresses, tarifs et créneaux confirmés."],
["Pendant les courses","Affectations ; retards prévisibles ; panne ou incident ; client prévenu ; nouvelle heure estimée."],
["Fin de journée","Statut final de chaque commande ; preuve de remise ; plaintes ; argent encaissé ; dépenses et reçus."],
["Fin de semaine","Retards et échecs récurrents ; pannes ; commandes en attente ; paiements dus ; actions à relancer."]
]),[43*mm,135*mm]),Spacer(1,2*mm),
P("Réunion mensuelle en 45 minutes","H2x"),
B("<b>1. Activité :</b> commandes reçues, terminées à l'heure, en retard, échouées, annulées."),
B("<b>2. Expérience client :</b> plaintes, remboursements, clients qui ne recommandent plus et causes documentées."),
B("<b>3. Équipe et véhicules :</b> absences, durées d'indisponibilité, pannes, coûts et courses perturbées."),
B("<b>4. Finances :</b> recettes facturées, encaissées, dépenses, résultat et montant restant dû."),
B("<b>5. Décisions :</b> choisir deux ou trois actions, un responsable, une échéance et un indicateur de vérification."),
P("Registre des actions","H2x")]
S += [make_table(rows_from([
["Problème constaté","Action","Responsable","Échéance","Indicateur au mois suivant"],
["Pannes fréquentes","Contrôle pré-départ + calendrier d'entretien","Gestionnaire de flotte","À définir","Pannes, jours d'arrêt, coût par véhicule"],
["Adresses incomplètes","Confirmer le point de départ et la destination avant affectation","Responsable dispatch","À définir","Échecs pour adresse / client injoignable"],
["Prix contestés","Confirmer le prix total au client avant départ","Service client","À définir","Plaintes tarifaires / remboursements"]
]),[39*mm,49*mm,31*mm,24*mm,35*mm]),Spacer(1,2*mm),
P("Ordre de réalisation du système","H2x"),
P("<b>Étape 1 - Fondations :</b> commandes, statuts, affectations, horaires et historique. <b>Étape 2 - Incidents et qualité :</b> pannes, plaintes, disponibilités et véhicules. <b>Étape 3 - Finances et décisions :</b> dépenses liées, encaissements, indicateurs mensuels, exports et actions correctives.","Bodyx"),
P("Maîtrise du suivi","H2x"),
P("L'entreprise maîtrise son activité quand elle peut répondre, pour chaque livraison : qui l'a faite, quand, avec quel véhicule, si elle est arrivée à l'heure, ce qui s'est passé en cas de problème, combien elle a rapporté, combien elle a coûté et quelle amélioration a été décidée.","Callout"),
P("Document de travail détaillé. Les données d'exemple doivent être remplacées et les tarifs, règles comptables et modalités de collecte validés par l'entreprise avant mise en production.","Smallx")]

doc.build(S,onFirstPage=footer,onLaterPages=footer)
print(OUT.resolve())
