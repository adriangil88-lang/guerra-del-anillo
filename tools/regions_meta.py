# nation: E elfos D enanos N norte R rohan G gondor I isengard S sauron H sur/este ; None = sin nación
# st: B baluarte(2PV) C ciudad(1PV) V villa ; port: puerto ; fort: fortificación ; ? = dudoso (verificar)
M={
'Forlindon':(None,None),'Ered Luin del Norte':('D',None),'Ered Luin':('D','V'),'Puertos Grises':('E','B'),'Harlindon':(None,None),
'Colinas de la Torre':(None,None),'Evendim':(None,None),'Arnor':(None,None),'Angmar':('S','B'),'Monte Gram':(None,None),
'Monte Gundabad':('S','B'),'Landas de Etten':(None,None),'Quebradas del Norte':('N',None),'Colinas del Viento':(None,None),
'Bree':('N','V'),'Los Gamos':('N',None),'La Comarca':('N','C'),'Bosque Viejo':(None,None),'Ered Luin del Sur':(None,None),
'Quebradas del Sur':(None,None),'Cardolan':(None,None),'Minhiriath':(None,None),'Tharbad':(None,None),'Enedwaith':(None,None),
'Bosque de los Trolls':(None,None),'Rivendel':('E','B'),'Vados del Bruinen':(None,None),'Paso Alto':(None,None),
'Puerta de los Trasgos':(None,None),'Nido de Águilas':(None,None),'Antiguo Vado':(None,None),'Campos Gladios':(None,None),
'Moria':('S','B'),'Acebeda':(None,None),'Lórien':('E','B'),'Valle Sombrío':(None,None),'Valle Septentrional del Anduin':(None,None),
'Valle Meridional del Anduin':(None,None),'Tierras Brunas del Norte':('I','V'),'Tierras Brunas del Sur':('I','V'),
'Quebrada de Rohan':(None,None),'Orthanc':('I','B'),'Vados del Isen':('R','fort'),'Abismo de Helm':('R','B'),
'Drúwaith Iaur':(None,None),'Andrast':(None,None),'Anfalas':('G',None),'Erech':('G',None),'Dol Amroth':('G','B'),
'Fangorn':(None,None),'Oestemnet':('R','V'),'Estemnet':('R',None),'Folde':('R','V'),'Edoras':('R','C'),'Lamedon':('G','V'),
'Bosque de Druadan':('G',None),'Minas Tirith':('G','B'),'Lossarnach':('G','V'),'Pelargir':('G','C'),'Osgiliath':('G','fort'),
'Ciénaga de los Muertos':(None,None),'Emyn Muil Occidentales':(None,None),'Emyn Muil Orientales':(None,None),
'Ithilien del Norte':(None,None),'Ithilien del Sur':(None,None),'Harondor del Oeste':(None,None),'Harondor del Este':(None,None),
'Umbar':('H','B'),'Cercano Harad':('H','V'),'Khand':('H',None),'Lejano Harad':('H','C'),'Nurn':('S','V'),'Minas Morgul':('S','B'),
'Morannon':('S','B'),'Gorgoroth':('S',None),'Barad-Dûr':('S','B'),'Dagorlad':(None,None),'Montañas de Ceniza':(None,None),
'Tierras de Nadie':(None,None),'Tierras Pardas Orientales':(None,None),'Tierras Pardas Occidentales':(None,None),
'Dol Guldur':('S','B'),'Parth Celebrant':(None,None),'Dorwinion Meridional':(None,None),'Dorwinion Septentrional':(None,None),
'Rhovanion Meridional':(None,None),'Rhovanion Septentrional':(None,None),'Valle del Celduin':(None,None),
'Valle del Carnen':(None,None),'Rhûn del Norte':('H','V'),'Rhûn del Este':('H',None),'Rhûn del Sur':('H','V'),
'Erebor':('D','B'),'Colinas de Hierro':('D',None),'Valle':('N','C'),'Reino del Bosque':('E','B'),'Brezal Marchito':(None,None),
'Bosque Negro Septentrional':(None,None),'Bosque Negro Occidental':(None,None),'Carroca':('N','V'),'Rhosgobel':(None,None),
'Viejo Camino del Bosque':(None,None),'Estrechos del Bosque':(None,None),'Bosque Negro Oriental':(None,None),'Bosque Negro Meridional':(None,None),
}
PORTS=['Puertos Grises','Dol Amroth','Pelargir','Umbar']  # verificar
# aristas bloqueadas por línea negra gruesa (reglamento: frontera cubierta = no adyacentes)
BLACK_REMOVE=[('Rivendel','Nido de Águilas'),('Rivendel','Puerta de los Trasgos'),('Moria','Campos Gladios'),('Moria','Valle Sombrío'),
 ('Orthanc','Fangorn'),('Fangorn','Tierras Brunas del Norte'),('Fangorn','Tierras Brunas del Sur')]
INITIAL={ # reglamento (Dized + PDF oficial coinciden): región -> (nación, regulares, élites, líderes, nazgul)
'Erebor':('D',1,2,1,0),'Ered Luin':('D',1,0,0,0),'Colinas de Hierro':('D',1,0,0,0),
'Puertos Grises':('E',1,1,1,0),'Rivendel':('E',0,2,1,0),'Reino del Bosque':('E',1,1,1,0),'Lórien':('E',1,2,1,0),
'Minas Tirith':('G',3,1,1,0),'Dol Amroth':('G',3,0,0,0),'Osgiliath':('G',2,0,0,0),'Pelargir':('G',1,0,0,0),
'Bree':('N',1,0,0,0),'Carroca':('N',1,0,0,0),'Valle':('N',1,0,1,0),'Quebradas del Norte':('N',0,1,0,0),'La Comarca':('N',1,0,0,0),
'Edoras':('R',1,1,0,0),'Vados del Isen':('R',2,0,1,0),'Abismo de Helm':('R',1,0,0,0),
'Orthanc':('I',4,1,0,0),'Tierras Brunas del Norte':('I',1,0,0,0),'Tierras Brunas del Sur':('I',1,0,0,0),
'Barad-Dûr':('S',4,1,0,1),'Dol Guldur':('S',5,1,0,1),'Gorgoroth':('S',3,0,0,0),'Minas Morgul':('S',5,0,0,1),'Moria':('S',2,0,0,0),
'Monte Gundabad':('S',2,0,0,0),'Nurn':('S',2,0,0,0),'Morannon':('S',5,0,0,1),
'Lejano Harad':('H',3,1,0,0),'Cercano Harad':('H',3,1,0,0),'Rhûn del Norte':('H',2,0,0,0),'Rhûn del Sur':('H',3,1,0,0),'Umbar':('H',3,0,0,0)}
REINF={'D':(2,3,3,0),'E':(2,4,0,0),'G':(6,4,3,0),'N':(6,4,3,0),'R':(6,4,3,0),'I':(6,5,0,0),'S':(8,4,0,4),'H':(10,3,0,0)}
