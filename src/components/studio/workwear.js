import * as T from "three";

// Rest coordinates keep the weave and stitches fixed to the cloth, even
// when the skeleton changes the length or orientation of a limb.
export function workwear() {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    envMapIntensity: 0.59,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 cut;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncut=position;",
      );
    shader.fragmentShader =
      `
    varying vec3 cut;
    float stitch(float d,float width){
      float aa=max(.0004,fwidth(d)*.52);
      return 1.-smoothstep(width-aa,width+aa,abs(d));
    }
    float panel(vec2 xy,vec2 size){
      return max(abs(xy.x)-size.x,abs(xy.y)-size.y);
    }
    float seam(float d){
      return 1.-.66*stitch(d,.0017)+.35*stitch(d+.0035,.001);
    }
    vec3 tailoring(vec3 base){
      float x=cut.x, y=cut.y, z=abs(cut.z);
      vec2 sleeve=mat2(.6585,.7526,-.7526,.6585)*vec2(z-.19,y-.471);
      float side=smoothstep(.025,.062,sleeve.y)*smoothstep(.19,.235,z);
      float shade=1.;
      // Double-stitched cuff and a short woven detail on the outer sleeve.
      if(y>.20 && z>.18){
        shade*=seam(sleeve.x-.155)*seam(sleeve.x-.163);
        shade*=seam(sleeve.x-.031-.55*abs(x+.02));
        vec2 uv=vec2(x+.021,sleeve.x-.096);
        float edge=panel(uv,vec2(.042,.026));
        shade*=1.-.25*side*stitch(edge,.002);
        shade*=1.-.32*side*(1.-smoothstep(-.002,.002,edge));
        float trim=stitch(uv.y+.003,.003)*stitch(uv.x,.025);
        base+=side*vec3(.38,.275,.149)*trim;
      }
      if(y>.095 && z<.22){
        float back=smoothstep(.027,.079,x);
        shade*=mix(1.,seam(y-.427-.16*z)*seam(z-.106-.07*y),back);
        float front=smoothstep(.082,.114,-x);
        shade*=mix(1.,seam(z-.008)*seam(panel(vec2(z-.093,y-.337),vec2(.052,.05))),front);
      }
      if(y<.154 && z<.30){
        // Gathered waist with a recessed band. Flat thigh pocket with a flap.
        shade*=1.-.48*stitch(y-.074,.019)*(1.-stitch(z-.105,.009));
        shade*=seam(y-.096)*seam(y-.054);
        vec2 uv=vec2(x+.031,y+.177);
        float pocket=panel(uv,vec2(.060,.083));
        float outer=smoothstep(.166,.194,z);
        float flap=stitch(uv.y-.054,.003)*stitch(uv.x,.061);
        shade*=mix(1.,seam(pocket)*(1.-.70*flap+.15*stitch(uv.y-.068,.010)*stitch(uv.x,.059)),outer);
        shade*=mix(1.,seam(x+.029),outer*smoothstep(.085,.091,abs(uv.y)));
      }
      // Compressed fabric collects at the knees and under the waistband.
      float gather=stitch(y+.43,.115)+stitch(y-.132,.046)+stitch(y+.796,.055);
      float bias=167.*y+32.*x+44.*z+sin(z*42.+y*28.);
      shade*=1.+.14*gather*sin(bias)*sin(bias*.47+9.*z);
      vec3 cell=floor(cut*870.);
      float thread=fract(sin(dot(cell,vec3(12.31,23.62,41.13)))*313.478);
      float attenuation=1.-smoothstep(.001,.009,length(fwidth(cut)));
      return base*shade*(1.+.28*attenuation*(thread-.5));
    }
  ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    if(diffuseColor.r<.092)diffuseColor.rgb=tailoring(diffuseColor.rgb);
  `,
      );
  };
  return material;
}
