/* Fotoğraf Ustası — PDF Lightroom reçete motoru (v2 - Temperature/Tint düzeltildi)
   01–08 reçeteleri: Işık, Renk, HSL, Renk Derecelendirme, Ton Eğrisi,
   Efektler, Detay, Optik, Kalibrasyon ve Maskeleme. */
(() => {
  'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const HSL=new Float32Array(3), RGB=new Float32Array(3);
  function rgb2hsl(r,g,b){const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0,s=0,l=(mx+mn)/2;if(d){s=l>.5?d/(2-mx-mn):d/(mx+mn);if(mx===r)h=(g-b)/d+(g<b?6:0);else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60}HSL[0]=h;HSL[1]=s;HSL[2]=l}
  function hue2(p,q,t){if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<.5)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p}
  function hsl2rgb(h,s,l){if(s<.0001){RGB[0]=RGB[1]=RGB[2]=l;return}const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q,hh=(((h%360)+360)%360)/360;RGB[0]=hue2(p,q,hh+1/3);RGB[1]=hue2(p,q,hh);RGB[2]=hue2(p,q,hh-1/3)}
  const colors=['red','orange','yellow','green','aqua','blue','purple','magenta'];
  const S=(key,label,min,max,def=0,step=1)=>({key,label,min,max,def,step});
  const GROUPS=[
    {id:'light',title:'1. Işık',open:true,items:[S('exposure','Pozlama (EV)',-3,3,0,.05),S('contrast','Kontrast',-100,100),S('highlights','Parlak alanlar',-100,100),S('shadows','Gölgeler',-100,100),S('whites','Beyazlar',-100,100),S('blacks','Siyahlar',-100,100)]},
    {id:'color',title:'2. Renk',items:[S('temperature','Sıcaklık',-50,50),S('tint','Ton (Tint)',-50,50),S('vibrance','Canlılık',-100,100),S('saturation','Doygunluk',-100,100)]},
    {id:'hsl',title:'3. HSL / Siyah Beyaz Karışımı',items:colors.flatMap(c=>[S(`hsl_${c}_hue`,`${c[0].toUpperCase()+c.slice(1)} · Ton`,-100,100),S(`hsl_${c}_sat`,`${c[0].toUpperCase()+c.slice(1)} · Doygunluk`,-100,100),S(`hsl_${c}_lum`,`${c[0].toUpperCase()+c.slice(1)} · Açıklık`,-100,100)])},
    {id:'grading',title:'4. Renk Derecelendirme',items:[S('grade_shadow_hue','Gölgeler · Ton',0,360),S('grade_shadow_sat','Gölgeler · Doygunluk',0,100),S('grade_shadow_lum','Gölgeler · Parlaklık',-100,100),S('grade_mid_hue','Orta tonlar · Ton',0,360),S('grade_mid_sat','Orta tonlar · Doygunluk',0,100),S('grade_mid_lum','Orta tonlar · Parlaklık',-100,100),S('grade_high_hue','Parlak alanlar · Ton',0,360),S('grade_high_sat','Parlak alanlar · Doygunluk',0,100),S('grade_high_lum','Parlak alanlar · Parlaklık',-100,100),S('grade_blend','Karıştırma',0,100,50),S('grade_balance','Denge',-100,100)]},
    {id:'curve',title:'5. Ton Eğrisi',items:[S('curve_black_in','Siyah · Giriş',0,100),S('curve_black_out','Siyah · Çıkış',0,100),S('curve_dark_in','Koyu · Giriş',0,100,25),S('curve_dark_out','Koyu · Çıkış',0,100,25),S('curve_mid_in','Orta · Giriş',0,100,50),S('curve_mid_out','Orta · Çıkış',0,100,50),S('curve_light_in','Açık · Giriş',0,100,75),S('curve_light_out','Açık · Çıkış',0,100,75),S('curve_white_in','Beyaz · Giriş',0,100,100),S('curve_white_out','Beyaz · Çıkış',0,100,100),S('curve_param_black','Parametrik · Siyahlar',-100,100),S('curve_param_dark','Parametrik · Koyu tonlar',-100,100),S('curve_param_mid','Parametrik · Orta tonlar',-100,100),S('curve_param_light','Parametrik · Açık tonlar',-100,100),S('curve_param_white','Parametrik · Beyazlar',-100,100)]},
    {id:'effects',title:'6. Efektler',items:[S('texture','Doku',-100,100),S('clarity','Netlik',-100,100),S('dehaze','Pus giderme',-100,100),S('vignette','Vinyet',-100,100),S('vig_mid','Vinyet · Orta nokta',0,100,50),S('vig_round','Vinyet · Yuvarlaklık',-100,100),S('vig_feather','Vinyet · Geçiş',0,100,50),S('vig_highlights','Vinyet · Parlak alanlar',0,100),S('grain','Gren',0,100),S('grain_size','Gren boyutu',0,100,25),S('grain_rough','Gren pürüzlülüğü',0,100,50)]},
    {id:'detail',title:'7. Detay',items:[S('sharp','Keskinleştirme',0,150),S('sharp_radius','Yarıçap',.5,3,1,.1),S('sharp_detail','Detay',0,100,25),S('sharp_mask','Maskeleme',0,100),S('noise','Parazit azaltma',0,100),S('noise_detail','Parazit detayı',0,100,50),S('noise_contrast','Parazit kontrastı',-100,100),S('color_noise','Renk paraziti azaltma',0,100,25),S('color_detail','Renk detayı',0,100,50),S('color_smooth','Renk düzgünlüğü',0,100,50)]},
    {id:'optics',title:'8. Optik ve Geometri',items:[S('chromatic','Kromatik sapmaları kaldır',0,1,1),S('lens','Lens düzeltmelerini etkinleştir',0,1,1),S('vertical','Dikey',-100,100),S('horizontal','Yatay',-100,100),S('rotate','Döndürme',-180,180),S('scale','Ölçek',50,150,100),S('offset_x','X ofseti',-100,100),S('offset_y','Y ofseti',-100,100)]},
    {id:'calibration',title:'9. Kalibrasyon',items:[S('cal_red_hue','Kırmızı birincil · Ton',-100,100),S('cal_red_sat','Kırmızı birincil · Doygunluk',-100,100),S('cal_green_hue','Yeşil birincil · Ton',-100,100),S('cal_green_sat','Yeşil birincil · Doygunluk',-100,100),S('cal_blue_hue','Mavi birincil · Ton',-100,100),S('cal_blue_sat','Mavi birincil · Doygunluk',-100,100)]},
    {id:'masks',title:'10. Maskeleme',items:[]},
  ];
  const DEFAULTS={}; for(const g of GROUPS)for(const i of g.items)DEFAULTS[i.key]=i.def;
  const baseMasks=[['Maske 1','Pozlama','Kontrast','Doku','Netlik'],['Maske 2','Pozlama','Kontrast','Doku','Netlik'],['Maske 3','Pozlama','Kontrast','Doku','Netlik'],['Maske 4','Pozlama','Kontrast','Doku','Netlik'],['Maske 5','Pozlama','Kontrast','Doku','Netlik']];
  for(let i=0;i<5;i++){DEFAULTS[`mask${i}_name`]=baseMasks[i][0];DEFAULTS[`mask${i}_exposure`]=0;DEFAULTS[`mask${i}_contrast`]=0;DEFAULTS[`mask${i}_texture`]=0;DEFAULTS[`mask${i}_clarity`]=0;}
  const maskItems=[]; for(let i=0;i<5;i++) maskItems.push(S(`mask${i}_exposure`,`${i+1} · Maske · Pozlama`,-2,2,0,.05),S(`mask${i}_contrast`,`${i+1} · Maske · Kontrast`,-100,100),S(`mask${i}_texture`,`${i+1} · Maske · Doku`,-100,100),S(`mask${i}_clarity`,`${i+1} · Maske · Netlik`,-100,100)); GROUPS.find(g=>g.id==='masks').items=maskItems;
  const names=['01 – Sisli Dağ','02 – Sonbahar Sineması','03 – Altın Saat','04 – Belgesel S&B','05 – Sinematik Portre','06 – Kış Sessizliği','07 – Derin Orman','08 – Minimalist Güzel Sanat'];
  const purposes=['Sisli dağ · Gizemli ve dramatik','Sonbahar · Sinematik renkler','Gün batımı · Altın saat','Siyah beyaz · Belgesel ve fine art','Portre · Sinematik insan hikâyeleri','Kış · Soğuk ve minimal','Orman · Derin yeşiller','Minimalist · Sisli ve şiirsel'];
  const AI_PROMPTS = {
    recipe1: 'Transform this photograph into a moody, dramatic misty mountain fine-art photograph. Deepen atmospheric perspective with layered cool slate-blue shadows and soft, natural low-hanging mist weaving between terrain depths. Keep rock, tree, and natural surface textures razor-authentic and crisp. Never wash out the image into flat white haze or make it look plastic.',
    recipe2: 'Grade this photograph as an evocative autumn cinema still. Enrich warm amber, burnt orange, and earthy brown tones while muting harsh greens into deep olive. Add gentle shadow depth with a subtle cool teal-slate undertone and soft golden highlight roll-off, preserving natural foliage and organic film texture.',
    recipe3: 'Re-interpret the lighting of this photograph as authentic golden hour sunlight. Cast soft, directional late-afternoon warmth across surfaces with long delicate shadows, warm luminous highlights, and gentle amber atmospheric glow. Keep highlights controlled (no blown-out sky) and preserve natural skin/surface micro-texture.',
    recipe4: 'Convert this photograph into a timeless documentary fine-art black and white photograph in the spirit of classic silver gelatin prints. Build rich tonal separation from deep velvety blacks to crisp luminous whites, preserve subtle midtone textures and natural film grain, and avoid artificial HDR halos or muddy grays.',
    recipe5: 'Enhance this photograph with refined cinematic portrait lighting and color grading. Soften harsh transitions on skin while strictly preserving natural pores and facial identity. Balance warm, natural skin tones against subtly cooled shadows and gentle background falloff. Avoid over-smoothed plastic skin.',
    recipe6: 'Give this photograph a quiet, minimalist winter atmosphere. Shift overall balance toward crisp cool silver-blues, keep snow and bright areas clean and detailed with zero clipping, deepen dark trunks and structures for serene contrast, and preserve delicate natural texture.',
    recipe7: 'Develop this photograph with deep, lush forest tones. Shift greens toward rich emerald and pine hues while eliminating neon yellow-green casts. Enhance dappled forest light filtering through the canopy, deepen mossy shadows, and maintain crisp natural bark and leaf detail.',
    recipe8: 'Elevate this photograph into a poetic, minimalist fine-art print. Reduce distracting saturation, soften excessive micro-contrast into gentle tonal harmony, introduce subtle airy mist/separation in the background, and keep the main subject grounded with delicate natural texture.'
  };
  const L=[[-.35,30,-65,-25,-20,-35],[.10,20,-55,30,15,-25],[.15,25,-75,25,20,-30],[-.20,35,-65,30,25,-40],[.20,15,-40,35,10,-25],[.15,15,-65,35,25,-25],[-.10,25,-50,30,10,-30],[-.20,12,-40,40,15,-20]];
  const C=[[-8,4,-15,-10],[10,5,20,5],[18,6,20,8],[0,0,0,-100],[5,6,12,-5],[-10,3,-12,-10],[-3,5,18,-5],[-7,4,-25,-20]];
  const H=[[[0,-20,0],[-5,-25,-5],[-15,-35,-10],[-20,-30,-15],[-10,-20,5],[-12,-25,-15],[5,-30,-5],[0,-30,0]],[[5,10,5],[-10,25,15],[-25,30,10],[-35,-30,-10],[-20,-25,0],[-15,-20,-15],[0,-30,0],[0,-30,0]],[[5,15,5],[-8,30,15],[-20,25,10],[-20,-40,-10],[-10,-20,-5],[-15,-25,-20],[5,-15,0],[0,-15,0]],[[0,10,0],[0,20,0],[0,15,0], [0,-10,0],[0,-10,0],[0,-25,0],[-10,-10,0],[0,0,0]],[[3,-5,5],[-5,-8,18],[-15,-25,5],[-20,-35,-10],[-10,-30,0],[-10,-25,-15],[0,-25,0],[0,-25,0]],[ [0,-20,0],[-5,-25,5],[-15,-35,5],[-20,-35,-10],[-10,-10,15],[-10,5,15],[0,-20,0],[0,-20,0]],[[0,-15,0],[-5,-20,5],[-20,-25,-5],[15,20,-20],[-15,-15,-10],[-15,-20,-20],[0,-25,0],[0,-25,0]],[[0,-35,0],[-5,-35,5],[-10,-45,5],[-15,-50,-5],[-10,-35,10],[-10,-40,10],[0,-40,0],[0,-40,0]] ];
  const G=[[[215,12,-5],[205,7,0],[40,5,3],50,-15],[[200,8,-5],[35,15,5],[45,20,8],60,20],[[220,12,-8],[30,15,5],[40,30,12],65,35],[[220,4,-5],[35,3,0],[45,5,3],50,0],[[215,8,-5],[30,10,5],[40,12,8],60,15],[[220,15,-5],[210,8,2],[205,5,8],55,-20],[[155,12,-8],[135,8,0],[45,8,5],60,-10],[[215,8,-3],[210,5,3],[40,4,8],50,-10]];
  const Q=[[[0,5],[25,20],[50,48],[75,82],[100,100],[-8,-10,3,8,5]],[[0,4],[25,22],[50,52],[75,80],[100,100],[3,-5,5,8,5]],[[0,3],[25,20],[50,52],[75,84],[100,100],[-5,-5,5,10,8]],[[0,0],[25,18],[50,50],[75,85],[100,100],[-10,-15,0,15,10]],[[0,5],[25,22],[50,52],[75,82],[100,100],[3,-5,5,8,5]],[[0,4],[25,23],[50,52],[75,82],[100,100],[2,-5,3,8,8]],[[0,3],[25,20],[50,50],[75,82],[100,100],[-5,-8,0,8,5]],[[0,8],[25,24],[50,52],[75,80],[100,100],[8,-5,3,6,5]]];
  const E=[ [15,20,22,-18,35,0,75,20,8,20,30],[20,12,8,-15,40,0,80,25,10,22,35],[10,15,12,-15,40,0,80,30,5,20,25],[25,30,10,-20,35,0,80,15,18,25,45],[-5,-8,3,-15,40,0,85,30,5,20,25],[-5,-10,8,-12,40,0,85,30,5,20,25],[25,18,12,-18,35,0,80,20,5,20,25],[-5,-12,5,-12,45,0,90,25,12,25,35] ];
  const D=[[45,1,25,75,15,50,0,25,50,50],[40,1,25,70,15,50,0,25,50,50],[35,1,20,70,20,50,0,25,50,50],[50,1,35,80,20,50,5,0,50,50],[40,1,20,80,20,50,0,25,50,50],[40,1,25,75,20,50,0,25,50,50],[50,1,30,80,20,50,0,25,50,50],[30,1,20,85,25,50,0,25,50,50]];
  const CAL=[[5,-5,-10,-10,-15,-10],[10,10,-15,-5,-20,15],[10,15,-5,-10,-20,20],[0,0,0,0,0,0],[5,8,-5,-5,-10,8],[5,-5,-5,-10,-15,15],[5,5,-15,10,-10,15],[0,-10,-5,-15,-10,-15]];
  const MASKS=[[['Dağ zirveleri',.15,15,25,20],['Sis alanları',.20,-10,-25,-20],['Gökyüzü',-.35,15,5,5],['Koyu kayalıklar',-.10,20,30,20],['Ön plan',-.15,10,20,10]],[['Sarı yapraklar',.20,10,20,10],['Turuncu yapraklar',.15,10,15,10],['Gökyüzü',-.30,15,0,5],['Ağaç gövdeleri',-.10,20,25,15],['Ön plan',.10,10,15,10]],[['Güneş çevresi',.20,-35,15,10],['Gökyüzü',-.30,-40,8,10],['Ufuk çizgisi',.10,-20,10,5],['Su yansıması',.20,-25,8,10],['Ön plan',-.15,0,3,0]],[['Yüz / Ana figür',.20,10,5,5],['Gözler veya önemli detay',.10,15,10,15],['Arka plan',-.25,10,10,5],['Gökyüzü',-.35,20,5,5],['Ön plan',-.10,15,20,15]],[['Yüz',.25,0,-10,-5],['Gözler',.10,0,10,15],['Saç',.05,0,15,10],['Kıyafet',-.10,0,15,10],['Arka plan',-.35,0,-10,-10]],[['Kar yüzeyi',.20,0,-10,0],['Ağaçlar',-.15,-5,25,0],['Gökyüzü',-.30,-5,5,0],['Dağlar',.10,-3,15,0],['Ön plan',.10,0,10,0]],[['Yeşil yapraklar',.15,10,25,15],['Ağaç gövdeleri',-.10,20,25,20],['Orman içi ışık',.25,5,-10,-5],['Su yüzeyi',.15,-5,-20,-15],['Arka plan',-.20,10,10,5]],[['Ana ağaç / figür',.10,20,20,15],['Sis',.25,-20,-25,-20],['Gökyüzü',-.15,-5,-10,-10],['Zemin',-.10,10,10,5],['Arka plan',.10,-10,-15,-10]]];
  function makeRecipe(i){const v={...DEFAULTS};const l=L[i],c=C[i],g=G[i],q=Q[i],e=E[i],d=D[i],cal=CAL[i];[['exposure',l[0]],['contrast',l[1]],['highlights',l[2]],['shadows',l[3]],['whites',l[4]],['blacks',l[5]],['temperature',c[0]],['tint',c[1]],['vibrance',c[2]],['saturation',c[3]]].forEach(([k,x])=>v[k]=x);colors.forEach((name,j)=>{v[`hsl_${name}_hue`]=H[i][j][0];v[`hsl_${name}_sat`]=H[i][j][1];v[`hsl_${name}_lum`]=H[i][j][2]});[['shadow',g[0]],['mid',g[1]],['high',g[2]]].forEach(([type,x])=>{v[`grade_${type}_hue`]=x[0];v[`grade_${type}_sat`]=x[1];v[`grade_${type}_lum`]=x[2]});v.grade_blend=g[3];v.grade_balance=g[4];[['black',q[0]],['dark',q[1]],['mid',q[2]],['light',q[3]],['white',q[4]]].forEach(([k,x])=>{v[`curve_${k}_in`]=x[0];v[`curve_${k}_out`]=x[1]});['black','dark','mid','light','white'].forEach((k,j)=>v[`curve_param_${k}`]=q[5][j]);['texture','clarity','dehaze','vignette','vig_mid','vig_round','vig_feather','vig_highlights','grain','grain_size','grain_rough'].forEach((k,j)=>v[k]=e[j]);['sharp','sharp_radius','sharp_detail','sharp_mask','noise','noise_detail','noise_contrast','color_noise','color_detail','color_smooth'].forEach((k,j)=>v[k]=d[j]);['cal_red_hue','cal_red_sat','cal_green_hue','cal_green_sat','cal_blue_hue','cal_blue_sat'].forEach((k,j)=>v[k]=cal[j]);MASKS[i].forEach((m,j)=>{v[`mask${j}_name`]=m[0];v[`mask${j}_exposure`]=m[1];v[`mask${j}_contrast`]=m[2];v[`mask${j}_texture`]=m[3];v[`mask${j}_clarity`]=m[4]});return Object.freeze(v)}
  const PRESETS={};names.forEach((name,i)=>PRESETS[`recipe${i+1}`]=makeRecipe(i));
  function isActive(v){return Object.keys(DEFAULTS).some(k=>typeof v[k]==='number'&&Number(v[k])!==Number(DEFAULTS[k]))}
  async function process(data,w,h,input,opt={}){
    const v={...DEFAULTS,...input},cancel=opt.isCancelled||(()=>false);
    const contrast=v.contrast/100,exp=2**v.exposure;
    const temp=v.temperature*.002,tint=v.tint*.0015;
    for(let y=0;y<h;y++){
      for(let x=0;x<w;x++){
        const p=(y*w+x)*4;
        let r=data[p]/255*exp,g=data[p+1]/255*exp,b=data[p+2]/255*exp;
        const lum=.2126*r+.7152*g+.0722*b;
        const hi=Math.max(0,(lum-.58)/.42),sh=Math.max(0,(.42-lum)/.42);
        r+=-hi*v.highlights/100*.25+sh*v.shadows/100*.18;
        g+=-hi*v.highlights/100*.25+sh*v.shadows/100*.18;
        b+=-hi*v.highlights/100*.25+sh*v.shadows/100*.18;
        r+=v.whites/100*.10*(lum>.65?1:0)+v.blacks/100*.10*(lum<.35?1:0);
        g+=v.whites/100*.10*(lum>.65?1:0)+v.blacks/100*.10*(lum<.35?1:0);
        b+=v.whites/100*.10*(lum>.65?1:0)+v.blacks/100*.10*(lum<.35?1:0);
        r=(r-.5)*(1+contrast*.55)+.5;g=(g-.5)*(1+contrast*.55)+.5;b=(b-.5)*(1+contrast*.55)+.5;
        rgb2hsl(clamp(r,0,1),clamp(g,0,1),clamp(b,0,1));
        let hue=HSL[0],sat=HSL[1],light=HSL[2];
        const vib=v.vibrance/100;
        sat=clamp(sat*(1+v.saturation/100+vib*(1-sat)),0,1);
        for(let j=0;j<colors.length;j++){
          const d=Math.abs(hue-(j*45+10));
          const weight=Math.max(0,1-Math.min(d,360-d)/32);
          if(weight){hue+=v[`hsl_${colors[j]}_hue`]*.35*weight;sat=clamp(sat+v[`hsl_${colors[j]}_sat`]/100*.35*weight,0,1);light=clamp(light+v[`hsl_${colors[j]}_lum`]/100*.25*weight,0,1)}
        }
        hsl2rgb(hue,sat,light);
        // DÜZELTME: Temperature ve Tint artık hsl2rgb sonrasında uygulanıyor (üzerine yazılmıyor)
        r=RGB[0]+temp+tint;
        g=RGB[1]+tint*.15;
        b=RGB[2]-temp;
        const curveTone=(z)=>{const p=z<.25?v.curve_param_black:z<.5?v.curve_param_dark:z<.75?v.curve_param_mid:z<.92?v.curve_param_light:v.curve_param_white;return z+p/100*.14};
        const ct=clamp(curveTone(.2126*r+.7152*g+.0722*b),0,1); const curveMix=(ct-(.2126*r+.7152*g+.0722*b))*.55; r+=curveMix;g+=curveMix;b+=curveMix;
        const grade=(z,type)=>{const hueKey=`grade_${type}_hue`,satKey=`grade_${type}_sat`,lumKey=`grade_${type}_lum`;const amount=(v[satKey]/100)*.12*(type==='shadow'?1-z:type==='high'?z:1-Math.abs(z-.5)*1.5);if(amount<=0)return [0,0,0];hsl2rgb(v[hueKey],1,.5);return [(RGB[0]-.5)*amount+v[lumKey]/100*.03,(RGB[1]-.5)*amount+v[lumKey]/100*.03,(RGB[2]-.5)*amount+v[lumKey]/100*.03]};
        const gr=[...grade(lum,'shadow'),...grade(lum,'mid'),...grade(lum,'high')];r+=gr[0]+gr[3]+gr[6];g+=gr[1]+gr[4]+gr[7];b+=gr[2]+gr[5]+gr[8];
        const local=(v.texture*.0007+v.clarity*.001+v.dehaze*.0008);r+=(r-.5)*local;g+=(g-.5)*local;b+=(b-.5)*local;
        const yNorm=y/Math.max(1,h-1),xNorm=x/Math.max(1,w-1),dist=Math.hypot(xNorm-.5,yNorm-.5)/.707;const vig=1+v.vignette/100*.65*Math.max(0,dist-v.vig_mid/200);r*=vig;g*=vig;b*=vig;const grain=(v.grain/100)*(Math.sin(x*12.9898+y*78.233)*43758.5453%1)*.05;r+=grain;g+=grain;b+=grain;data[p]=clamp(r,0,1)*255;data[p+1]=clamp(g,0,1)*255;data[p+2]=clamp(b,0,1)*255
      }
      if((y&63)===0){if(cancel())return false;await new Promise(requestAnimationFrame)}
    }
    return true
  }
  async function apply(canvas,w,h,values,opt){const ctx=canvas.getContext('2d'),img=ctx.getImageData(0,0,w,h);const ok=await process(img.data,w,h,values,opt);if(ok)ctx.putImageData(img,0,0);return ok}
  function buildPanel(container){if(!container||container.dataset.built)return;container.dataset.built='1';for(const g of GROUPS){const det=document.createElement('details');det.className='recipe-section';if(g.open)det.open=true;const sum=document.createElement('summary');sum.textContent=g.title;det.append(sum);for(const it of g.items){const label=document.createElement('label');label.className='slider-row';label.htmlFor=it.key;const span=document.createElement('span');span.textContent=it.label;const out=document.createElement('output');out.id=`value-${it.key}`;out.textContent=String(it.def);label.append(span,out);const input=document.createElement('input');input.className='pro-slider';input.type='range';input.id=it.key;input.dataset.setting=it.key;input.min=it.min;input.max=it.max;input.step=it.step;input.value=it.def;det.append(label,input)}container.append(det)}}
  window.ForgeRecipe=Object.freeze({DEFAULTS,PRESETS,GROUPS,AI_PROMPTS,EFFECT_KEYS:Object.keys(DEFAULTS),isActive,process,apply,buildPanel,names,purposes});
})();
