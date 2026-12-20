/* Maschere di solo canale alfa. Le fotografie, i video e i ritagli della
   galleria conservano la propria geometria mentre cambia il bordo esterno. */
(() => {
  const page=document.documentElement;
  function brush(name,outline,seed,spread=44,blur=10) {
    const markup='<svg xmlns="http://www.w3.org/2000/svg" width="960" height="960" viewBox="0 0 960 960" preserveAspectRatio="none">'+
      '<defs><filter id="wash" x="-14%" y="-14%" width="128%" height="128%" color-interpolation-filters="sRGB">'+
      '<feTurbulence type="fractalNoise" baseFrequency=".010 .017" numOctaves="5" seed="'+seed+'" result="t"/>'+
      '<feDisplacementMap in="SourceGraphic" in2="t" scale="'+spread+'" xChannelSelector="R" yChannelSelector="G" result="rim"/>'+
      '<feTurbulence type="fractalNoise" baseFrequency=".105 .115" numOctaves="3" seed="'+(seed+7)+'" result="tooth"/>'+
      '<feDisplacementMap in="rim" in2="tooth" scale="29" xChannelSelector="R" yChannelSelector="B"/>'+
      '</filter><filter id="wet"><feGaussianBlur stdDeviation="'+blur+'"/></filter>'+
      '<path id="shape" d="'+outline+'" fill="white"/></defs>'+
      '<g filter="url(#wash)"><use href="#shape" filter="url(#wet)" stroke="white" stroke-width="42" opacity=".46"/>'+
      '<use href="#shape" stroke="white" stroke-width="11" opacity=".37"/><use href="#shape"/></g></svg>';
    page.style.setProperty('--'+name,'url("data:image/svg+xml;charset=utf-8,'+encodeURIComponent(markup)+'")');
  }
  brush('quay','M73 174 Q107 83 227 85 T453 50 C644 25 715 89 837 68 Q916 89 901 257 C887 371 939 502 911 620 S931 850 770 883 C597 910 502 874 358 901 S96 896 78 810 Q26 738 55 557 C72 397 11 333 73 174Z',4,74,14);
  brush('plate','M135 130 C232 26 349 72 476 43 S807 58 883 205 Q942 318 905 483 C875 601 957 728 823 831 C719 906 532 885 400 915 S89 874 56 678 Q22 545 65 399 C89 285 23 250 135 130Z',2,75,15);
  brush('film-mask','M104 108 C177 32 319 68 471 43 Q614 23 838 82 C923 107 889 251 918 441 Q905 609 888 800 C864 930 649 885 471 914 Q343 884 136 885 C40 840 83 717 50 573 Q64 464 45 344 C44 225 86 177 104 108Z',3,63,14);
  brush('round-print','M181 120C400 -29 750 51 853 258C959 479 913 672 754 811C641 927 363 945 204 824C27 688 -40 280 181 120Z',9,79,16);
  brush('catch-edge','M1100 78C784 73 729 116 547 87 S212 126 116 262 Q74 344 115 452 C176 592 60 643 176 785 S532 830 730 881 Q851 909 1090 856Z',7,84,20);
  brush('catch-mobile','M-85 94C209 76 304 167 498 110 Q744 45 1042 117 L1033 828 Q737 925 505 872 T-93 857Z',4,83,21);
  brush('drink','M91 434C87 294 142 201 298 143S667 6 834 91C925 143 930 294 903 466S992 706 826 825C721 890 532 847 363 894S49 833 63 702Q106 517 91 434Z',13,99,19);
  brush('spray','M-65 406 Q60 155 262 481 T586 394 Q791 180 1060 418 V1100 H-65Z',8,228,27);
})();
