import os, sys, tempfile
from PIL import Image
S=os.environ.get('SW_OUT',tempfile.gettempdir())+'/';I=[Image.open(S+n+'.png').convert('RGB') for n in sys.argv[2:]];w,h=I[0].size
o=Image.new('RGB',(w*2,h*((len(I)+1)//2)))
for k,i in enumerate(I):o.paste(i.resize((w,h)),(k%2*w,k//2*h))
o.save(S+sys.argv[1]+'.png')
