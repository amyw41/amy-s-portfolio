import sys
from PIL import Image, ImageDraw, ImageFont
f=sys.argv[1]; out=sys.argv[2]
lines=[("abcdefghijklm",64),("nopqrstuvwxyz",64),("1234567890 !?-;:=/ “quotes” ,.",48),
       ("scroll down!",56),("jump to jar",56),("amy's life map",56),("hi, i'm amy :)",32),("tiny label size 20px",20)]
im=Image.new('RGB',(1400,720),'white'); d=ImageDraw.Draw(im); y=24
for t,s in lines:
    d.text((40,y),t,font=ImageFont.truetype(f,s),fill='black'); y+=int(s*1.35)
im.save(out)
