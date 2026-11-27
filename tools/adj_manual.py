RAW="""
Forlindon: Ered Luin, Puertos Grises
Ered Luin del Norte: Ered Luin, Evendim
Ered Luin: Forlindon, Ered Luin del Norte, Evendim, Puertos Grises, Colinas de la Torre
Puertos Grises: Forlindon, Ered Luin, Colinas de la Torre, Harlindon
Harlindon: Puertos Grises, Colinas de la Torre, Ered Luin del Sur
Colinas de la Torre: Ered Luin, Evendim, La Comarca, Ered Luin del Sur
Evendim: Ered Luin del Norte, Ered Luin, Colinas de la Torre, La Comarca, Los Gamos, Quebradas del Norte, Arnor
Arnor: Evendim, Quebradas del Norte, Landas de Etten, Angmar
Angmar: Arnor, Landas de Etten, Monte Gram
Monte Gram: Angmar, Landas de Etten, Monte Gundabad
Monte Gundabad: Monte Gram, Landas de Etten, Bosque de los Trolls, Rivendel, Nido de Águilas
Landas de Etten: Arnor, Quebradas del Norte, Colinas del Viento, Bosque de los Trolls
Quebradas del Norte: Evendim, Los Gamos, Bree, Colinas del Viento
Colinas del Viento: Bosque de los Trolls, Quebradas del Sur, Bree
Bree: Los Gamos, Quebradas del Sur
Los Gamos: La Comarca, Bosque Viejo, Quebradas del Sur
La Comarca: Ered Luin del Sur, Bosque Viejo
Bosque Viejo: Quebradas del Sur, Cardolan, Ered Luin del Sur
Ered Luin del Sur: Cardolan, Minhiriath
Quebradas del Sur: Cardolan, Acebeda, Bosque de los Trolls, Vados del Bruinen
Cardolan: Acebeda, Tharbad, Minhiriath
Minhiriath: Tharbad, Enedwaith
Tharbad: Enedwaith, Tierras Brunas del Norte, Tierras Brunas del Sur
Enedwaith: Tierras Brunas del Sur, Quebrada de Rohan, Drúwaith Iaur
Bosque de los Trolls: Rivendel, Vados del Bruinen
Rivendel: Nido de Águilas, Puerta de los Trasgos, Paso Alto, Vados del Bruinen
Vados del Bruinen: Paso Alto, Moria, Acebeda
Paso Alto: Puerta de los Trasgos, Moria
Puerta de los Trasgos: Nido de Águilas, Antiguo Vado
Nido de Águilas: Carroca, Antiguo Vado
Antiguo Vado: Carroca, Rhosgobel, Campos Gladios
Campos Gladios: Rhosgobel, Moria, Valle Sombrío
Moria: Acebeda, Lórien, Valle Sombrío
Acebeda: Tierras Brunas del Norte, Lórien
Lórien: Tierras Brunas del Norte, Fangorn, Parth Celebrant, Valle Meridional del Anduin, Valle Sombrío
Valle Sombrío: Rhosgobel, Valle Septentrional del Anduin, Valle Meridional del Anduin
Valle Septentrional del Anduin: Rhosgobel, Valle Meridional del Anduin, Estrechos del Bosque, Dol Guldur
Valle Meridional del Anduin: Parth Celebrant, Dol Guldur
Tierras Brunas del Norte: Tierras Brunas del Sur, Fangorn
Tierras Brunas del Sur: Fangorn, Orthanc, Quebrada de Rohan
Quebrada de Rohan: Orthanc, Abismo de Helm, Enedwaith
Orthanc: Fangorn, Vados del Isen
Vados del Isen: Abismo de Helm, Oestemnet, Orthanc
Abismo de Helm: Oestemnet, Edoras, Erech, Anfalas, Drúwaith Iaur
Drúwaith Iaur: Andrast, Anfalas
Andrast: Anfalas
Anfalas: Erech, Dol Amroth
Erech: Edoras, Lamedon, Dol Amroth
Dol Amroth: Lamedon
Fangorn: Parth Celebrant, Estemnet, Oestemnet
Oestemnet: Estemnet, Folde, Edoras
Estemnet: Parth Celebrant, Folde, Tierras Pardas Occidentales, Emyn Muil Occidentales
Folde: Edoras, Bosque de Druadan, Emyn Muil Occidentales
Edoras: Lamedon
Lamedon: Folde, Bosque de Druadan, Lossarnach, Pelargir
Bosque de Druadan: Minas Tirith, Emyn Muil Occidentales, Ciénaga de los Muertos
Minas Tirith: Lossarnach, Osgiliath
Lossarnach: Pelargir
Pelargir: Osgiliath, Harondor del Oeste
Osgiliath: Ciénaga de los Muertos, Ithilien del Norte, Ithilien del Sur
Ciénaga de los Muertos: Emyn Muil Occidentales, Ithilien del Norte
Emyn Muil Occidentales: Ithilien del Norte, Tierras Pardas Occidentales
Emyn Muil Orientales: Tierras Pardas Orientales, Tierras de Nadie, Dagorlad, Ithilien del Norte, Emyn Muil Occidentales
Ithilien del Norte: Ithilien del Sur, Morannon, Minas Morgul, Dagorlad
Ithilien del Sur: Minas Morgul, Nurn, Harondor del Este, Harondor del Oeste
Harondor del Oeste: Harondor del Este, Umbar, Cercano Harad
Harondor del Este: Nurn, Cercano Harad, Khand
Umbar: Cercano Harad
Cercano Harad: Khand, Lejano Harad
Khand: Nurn, Lejano Harad
Nurn: Gorgoroth, Minas Morgul
Minas Morgul: Morannon, Gorgoroth
Morannon: Dagorlad, Gorgoroth, Barad-Dûr
Gorgoroth: Barad-Dûr
Barad-Dûr: Montañas de Ceniza
Dagorlad: Montañas de Ceniza, Tierras de Nadie
Montañas de Ceniza: Tierras de Nadie, Dorwinion Meridional, Rhûn del Sur
Tierras de Nadie: Dorwinion Meridional, Tierras Pardas Orientales
Tierras Pardas Orientales: Dol Guldur, Bosque Negro Meridional, Rhovanion Meridional, Tierras Pardas Occidentales
Tierras Pardas Occidentales: Dol Guldur, Parth Celebrant
Dol Guldur: Estrechos del Bosque, Bosque Negro Oriental, Bosque Negro Meridional
Parth Celebrant: Dol Guldur
Dorwinion Meridional: Dorwinion Septentrional, Rhûn del Sur, Rhovanion Meridional
Dorwinion Septentrional: Valle del Celduin, Rhovanion Meridional, Rhûn del Norte, Rhûn del Sur
Rhovanion Meridional: Rhovanion Septentrional, Valle del Celduin, Bosque Negro Meridional
Rhovanion Septentrional: Bosque Negro Oriental, Valle del Celduin, Bosque Negro Meridional, Valle del Carnen
Valle del Celduin: Valle del Carnen, Rhûn del Norte
Valle del Carnen: Valle, Colinas de Hierro, Rhûn del Este, Rhûn del Norte
Rhûn del Norte: Rhûn del Este
Rhûn del Este: Colinas de Hierro, Rhûn del Sur
Erebor: Colinas de Hierro, Brezal Marchito, Valle
Colinas de Hierro: Valle
Valle: Brezal Marchito, Reino del Bosque, Viejo Camino del Bosque
Reino del Bosque: Brezal Marchito, Bosque Negro Occidental, Viejo Camino del Bosque
Brezal Marchito: Bosque Negro Septentrional, Bosque Negro Occidental
Bosque Negro Septentrional: Carroca, Bosque Negro Occidental
Bosque Negro Occidental: Carroca, Viejo Camino del Bosque
Carroca: Rhosgobel, Viejo Camino del Bosque
Rhosgobel: Viejo Camino del Bosque, Estrechos del Bosque
Viejo Camino del Bosque: Estrechos del Bosque, Bosque Negro Oriental
Estrechos del Bosque: Bosque Negro Oriental
Bosque Negro Oriental: Bosque Negro Meridional
"""
def build():
    from seeds import S
    adj={k:set() for k in S}
    for line in RAW.strip().splitlines():
        a,b=line.split(':',1); a=a.strip()
        assert a in S,a
        for x in b.split(','):
            x=x.strip(); assert x in S,(a,x); adj[a].add(x); adj[x].add(a)
    return adj
