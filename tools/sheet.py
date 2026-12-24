import sys
from PIL import Image
o=sys.argv[1];n=sys.argv[2].split(',');c=int(sys.argv[3]) if len(sys.argv)>3 else 2
im=[Image.open(f'{o}/{k}.jpg') for k in n];w,h=im[0].size;s=Image.new('RGB',(w*c,h*(-(-len(n)//c))))
for i,k in enumerate(im):s.paste(k,((i%c)*w,(i//c)*h))
s.save(f'{o}/sheet.jpg',quality=88)
