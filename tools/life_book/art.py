# Prologue scenes (before the birth, Bhaktachintamani prakarans 4-16) drawn with the shared cast in directory/build/scenes.py,
# plus milestone scenes (directory/scenes) and setting illustrations (map pics.json) -> site/art.json
import json,glob,os
src=open('/mnt/project-files/directory/build/scenes.py',encoding='utf8').read().split('\nS={}')[0]
ns={}; exec(src,ns); g=ns['g']
def S(inner,t): return ns['svg'](inner,t)
sky,ground,floor,wall,stars,moon,sun,mountains,tree,mandir,house,river,fire,diya,rays,crowd,label,garland_top=[ns[k] for k in 'sky ground floor wall stars moon sun mountains tree mandir house river fire diya rays crowd label garland_top'.split()]
sage,sadhu,ramanand,dharmadev,bhaktimata,haribhakt,baby,shriji=[ns[k] for k in 'sage sadhu ramanand dharmadev bhaktimata haribhakt baby shriji'.split()]
GOLD=ns['GOLD'];SW=ns['SW']
def asura(x,y,s=1,col='#4B5D3A'):
    return g(f'<path d="M-40,0 L-30,-120 Q0,-150 30,-120 L40,0Z" fill="{col}" {SW}/><circle cx="0" cy="-150" r="30" fill="{col}" {SW}/><path d="M-22,-176 l-8,-22 l16,14Z M22,-176 l8,-22 l-16,14Z" fill="#E8E0C8" {SW}/><circle cx="-10" cy="-154" r="4" fill="#FFD45E"/><circle cx="10" cy="-154" r="4" fill="#FFD45E"/><path d="M-12,-136 q12,8 24,0" stroke="#111" stroke-width="2" fill="none"/>',x,y,s)
def hanuman(x,y,s=1):
    return g(f'<path d="M-34,0 L-26,-110 Q0,-130 26,-110 L34,0Z" fill="#E5822A" {SW}/><circle cx="0" cy="-138" r="26" fill="#C9772E" {SW}/><ellipse cx="0" cy="-128" rx="14" ry="10" fill="#F2C79A"/><path d="M34,-40 q60,-20 40,-90 q-10,-30 10,-40" fill="none" stroke="#C9772E" stroke-width="8"/><rect x="-60" y="-120" width="12" height="80" rx="5" fill="#8B5A2B" {SW}/><circle cx="-54" cy="-128" r="16" fill="#B8860B" {SW}/>',x,y,s)
def krishna(x,y,s=1):
    return g(f'<circle cx="0" cy="-150" r="70" fill="{GOLD}" opacity=".35"/>'+f'<path d="M-36,0 L-28,-110 Q0,-130 28,-110 L36,0Z" fill="#F2C14E" {SW}/><circle cx="0" cy="-140" r="26" fill="#3B6FB6" {SW}/><path d="M-10,-170 q10,-30 18,0" fill="#2E8B57" {SW}/><path d="M10,-172 q14,-26 6,-46" stroke="#1F7A4A" stroke-width="4" fill="none"/><rect x="-46" y="-104" width="92" height="7" rx="3" fill="#8B4513" transform="rotate(-12)"/>',x,y,s)
P=[
 ('pre-badri','બદરિકાશ્રમમાં ઋષિઓ','Rishis gather at Badrikashram',
  sky('#9FBCE0','#E3EDF7')+mountains(True,'#8FA3C7',380)+ground('#DCE6EF',430)+g(sage('sit','namaste'),480,470,1.15)+g(sage('sit','lap'),300,480,.95)+g(sage('sit','namaste'),660,480,.95)+crowd(540,7,60,900,.4)+label('બદરિકાશ્રમ','Rishis come for darshan of Nar-Narayan')),
 ('pre-curse','દુર્વાસાનો શાપ','Durvasa\'s curse',
  sky('#6E5C8A','#C9B3D6')+mountains(True,'#7D7FA8',400)+ground('#B9AFC9',430)+g(sage('stand','down'),720,490,1.15)+g(sage('sit','namaste'),330,480,1.0)+g(dharmadev('sit','namaste'),470,480,.9)+rays(720,330,12,260,'#FFFFFF',.18)+label('બદરિકાશ્રમ','Durvasa, unwelcomed, curses all to take birth on earth')),
 ('pre-asura','અધર્મ ફેલાવતા અસુરો','Asuras spread adharma',
  sky('#3A2E3E','#6E5560')+ground('#5A4A48',430)+asura(300,470,1.0)+asura(470,480,1.1,'#5B4A6E')+asura(650,470,.95,'#6B3A3A')+moon(820,100)+label('પૃથ્વી પર','Asuras plan to enter homes as false gurus')),
 ('pre-dharma','ઈટારમાં ધર્મદેવ','Dharmadev at Itar',
  sky('#F6D9A8','#FBEBD0')+ground('#CFAF7E',420)+tree(820,430,1,'#4E8F4E')+house(80,420,200,120)+g(dharmadev('stand','namaste'),430,480,1.1)+g(sage('stand','down'),600,480,1.0)+label('ઈટાર, સરવાર દેશ','Dharmadev (Hariprasad) studies the Vedas')),
 ('pre-vivah','ધર્મ-ભક્તિનો વિવાહ','Marriage of Dharma and Bhakti',
  wall('#F6E4BE')+floor('#C8925A',420)+garland_top()+fire(480,430,.5)+g(dharmadev('sit','namaste'),330,480,1.05)+g(bhaktimata('sit','namaste'),630,480,1.05)+label('છપૈયા','Dharmadev marries Bhakti (Premvati) of Chhapaiya')),
 ('pre-diksha','રામાનંદ સ્વામી પાસે દીક્ષા','Diksha from Ramanand Swami',
  sky('#F8E1B0','#FDF1D8')+river(470,'#6FA8DC')+g(ramanand('stand','bless'),480,470,1.15)+g(dharmadev('stand','namaste'),300,470,1.0)+g(bhaktimata('stand','namaste'),660,470,1.0)+label('પ્રયાગ','Ramanand Swami gives Dharma and Bhakti bhagvati diksha')),
 ('pre-boon','શ્રીકૃષ્ણનું વરદાન','Shri Krishna\'s boon',
  sky('#1F2E5A','#4C5E9A')+stars(40)+ground('#3B4A6A',430)+krishna(480,440,1.15)+g(dharmadev('stand','namaste'),280,480,1.0)+g(bhaktimata('stand','namaste'),690,480,1.0)+label('વૃંદાવન','"I will be born as your son," says Shri Krishna')),
 ('pre-hanuman','હનુમાનજીનું આશ્વાસન','Hanumanji\'s promise',
  sky('#F4C99A','#FDEDDC')+ground('#D2AE74',420)+mandir(800,420,.5,'#F3E6CF',1)+hanuman(480,480,1.1)+g(dharmadev('stand','namaste'),300,480,1.0)+label('છપૈયા','Hanumanji, as a brahmin, promises to protect the child')),
]
art={k:S(inner,en+' · '+gu) for k,gu,en,inner in P}
for f in glob.glob('/mnt/project-files/directory/scenes/1*.svg'): art['ms-'+os.path.basename(f)[:-4]]=open(f,encoding='utf8').read()
art.update(json.load(open('/mnt/project-files/map/build/pics.json')))
json.dump(art,open('/mnt/project-files/swaminarayanam-book/site/art.json','w'),ensure_ascii=False,separators=(',',':'))
for k,gu,en,inner in P: open(f'/tmp/bk/{k}.svg','w').write(art[k])
print(len(art),os.path.getsize('/mnt/project-files/swaminarayanam-book/site/art.json'))
