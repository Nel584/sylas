from django.db import migrations


CATEGORIES = [
    ('restaurants-restauration', 'Restaurants et restauration', 'Plats préparés, repas et commandes de restaurants', 'Utensils'),
    ('courses-supermarches', 'Courses et supermarchés', 'Courses du quotidien et produits de supermarché', 'ShoppingBasket'),
    ('pharmacies-parapharmacies', 'Pharmacies et parapharmacies', 'Médicaments et produits de parapharmacie', 'Pill'),
    ('boulangeries-patisseries', 'Boulangeries et pâtisseries', 'Pains, viennoiseries, gâteaux et pâtisseries', 'Croissant'),
    ('fruits-legumes', 'Fruits et légumes', 'Fruits frais, légumes et produits du marché', 'Carrot'),
    ('mode-accessoires', 'Mode et accessoires', 'Vêtements, chaussures et accessoires', 'Shirt'),
    ('electronique-informatique', 'Électronique et informatique', 'Appareils électroniques, accessoires et informatique', 'Laptop'),
    ('colis-documents', 'Colis et documents', 'Transport et livraison de colis et documents', 'Package'),
    ('boissons-eau', 'Boissons et eau', 'Boissons, eau et commandes de rafraîchissements', 'GlassWater'),
    ('cadeaux-fleurs', 'Cadeaux et fleurs', 'Bouquets, cadeaux et petites attentions', 'Flower2'),
    ('pressing-blanchisserie', 'Pressing et blanchisserie', 'Nettoyage, repassage et entretien du linge', 'WashingMachine'),
]


def add_delivery_categories(apps, schema_editor):
    Category = apps.get_model('core', 'Category')
    for category_id, name, description, icon in CATEGORIES:
        Category.objects.using(schema_editor.connection.alias).update_or_create(
            id=category_id,
            defaults={
                'name': name,
                'description': description,
                'icon': icon,
                'is_active': True,
            },
        )


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0006_authotpchallenge'),
    ]

    operations = [
        migrations.RunPython(add_delivery_categories, migrations.RunPython.noop),
    ]
