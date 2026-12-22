export const ROWDY_MODELS=[{id:'rowdy-1.0',label:'Rowdy 1.0',temperature:0.2,maxTokens:256,imageSteps:4},{id:'rowdy-1.5',label:'Rowdy 1.5',temperature:0.4,maxTokens:384,imageSteps:4},{id:'rowdy-2.0',label:'Rowdy 2.0',temperature:0.6,maxTokens:512,imageSteps:6},{id:'rowdy-2.5',label:'Rowdy 2.5',temperature:0.75,maxTokens:768,imageSteps:8},{id:'rowdy-3.0',label:'Rowdy 3.0',temperature:0.65,maxTokens:1024,imageSteps:8,default:true}];
export const DEFAULT_MODEL='rowdy-3.0';
export function resolveModel(id){return ROWDY_MODELS.some(m=>m.id===id)?id:DEFAULT_MODEL;}
export function modelById(id){return ROWDY_MODELS.find(m=>m.id===resolveModel(id));}
