
import { failedSourceLine, failedVideoMessage, SOURCE_PENDING_LINE, SOURCE_GIVEUP_LINE } from '/tmp/w/commons/public/cut/cut.js';
const NP=" Pick another clip.";
const rows=[
 ["Unsupported codec","Unsupported codec."+NP],
 ["Unsupported codec (hevc)","Unsupported codec (hevc)."+NP],
 ['He said "no"','He said "no."'+NP],
 ['He said "no."','He said "no."'+NP],
 ["Is it broken?","Is it broken?"+NP],
 ["Failed…","Failed…"+NP],
 ["Failed...","Failed..."+NP],
 ["Codec (hevc.)","Codec (hevc.)"+NP],
 ['(say "no")','(say "no").'+NP],
 ['"(hevc)"','"(hevc)."'+NP],
 ["  Unsupported codec  ","Unsupported codec."+NP],
 ["","The source video could not be prepared."+NP],
 ["   ","The source video could not be prepared."+NP],
 ['"',"The source video could not be prepared."+NP],
 ["()","The source video could not be prepared."+NP],
];
const out=[];
for (const [i,e] of rows){const g=failedSourceLine(i);out.push({in:i,input_type:"string",got:g,expected:e,match:g===e});}
const fb="The source video could not be prepared."+NP;
let g=failedSourceLine(); out.push({in:"(no argument: reason === undefined)",input_type:"undefined",got:g,expected:fb,match:g===fb});
g=failedSourceLine(undefined); out.push({in:"(explicit undefined)",input_type:"undefined",got:g,expected:fb,match:g===fb});
g=failedSourceLine(null); out.push({in:"(null)",input_type:"null",got:g,expected:fb,match:g===fb});
g=failedSourceLine("(undefined)"); out.push({in:"(undefined) as a string",input_type:"string",got:g,expected:"(undefined)."+NP,match:g==="(undefined)."+NP});
const toast=[ "", "   ", "Unsupported codec", "Unsupported codec (hevc)", 'He said "no"'].map(r=>({reason:r,toast:failedVideoMessage(r)}));
toast.push({reason:"(undefined)",toast:failedVideoMessage(undefined)});
console.log(JSON.stringify({node:process.version,rows:out,pending:SOURCE_PENDING_LINE,giveup:SOURCE_GIVEUP_LINE,toast_today:toast},null,1));
