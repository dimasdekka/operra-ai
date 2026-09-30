"""Create an original, quiet ambient bed, not a third-party music recording."""
from array import array
from math import sin, pi
from pathlib import Path
import wave
target=Path(__file__).resolve().parents[1]/'public'/'ambient.wav'
rate=22050
chords=[(130.81,196.00,261.63),(110.00,164.81,220.00),(146.83,196.00,293.66),(98.00,146.83,196.00)]
with wave.open(str(target),'wb') as out:
    out.setnchannels(1);out.setsampwidth(2);out.setframerate(rate)
    for second in range(480):
        samples=array('h')
        for i in range(rate):
            t=second+i/rate
            block=int(t//16);phase=t%16
            envelope=min(1,phase/3,(16-phase)/3,t/4,(480-t)/4)
            sound=sum(sin(2*pi*f*t)+.15*sin(2*pi*f*2*t) for f in chords[block%4])/3
            samples.append(int(sound*envelope*1100))
        out.writeframes(samples.tobytes())
print('Original 480-second ambient bed created')
