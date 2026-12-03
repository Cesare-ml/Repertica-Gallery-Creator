import * as T from 'three';
export function primitive(shape){
  switch(shape){
    case 'cylinder':return new T.CylinderGeometry(.5,.5,1,48);
    case 'sphere':return new T.SphereGeometry(.5,40,24);
    case 'cone':return new T.ConeGeometry(.5,1,48);
    case 'torus':return new T.TorusGeometry(.36,.14,18,64);
    case 'arch':{
      const s=new T.Shape();s.moveTo(-.5,-.5);s.lineTo(-.5,0);s.absarc(0,0,.5,Math.PI,0,true);s.lineTo(.5,-.5);s.lineTo(.34,-.5);s.lineTo(.34,0);s.absarc(0,0,.34,0,Math.PI,false);s.lineTo(-.34,-.5);s.closePath();
      const g=new T.ExtrudeGeometry(s,{depth:.2,bevelEnabled:false,curveSegments:32});g.center();return g;
    }
    default:return new T.BoxGeometry(1,1,1);
  }
}
