// Hand-drawn Alo identity: shared square-round bowls, flat stems and paired voices.
// Geometry only. All colors are supplied by CSS tokens or the asset generator.
export const markViewBox = '0 0 512 512';
export const wordmarkViewBox = '0 0 480 146';
export const iconScale = 1.08;
export const maskableScale = .76;
const voice = 'M104 82H206Q238 82 238 114V190Q238 215 217 222L239 243Q246 251 239 257Q234 260 229 256L183 226H104Q72 226 72 194V114Q72 82 104 82ZM108 111Q101 111 101 118V190Q101 197 108 197H202Q209 197 209 190V118Q209 111 202 111Z';
export const markPaths = [{d:voice},{d:voice,transform:'translate(512 512) rotate(180)'}];
export const wordmarkPaths = [
  {d:voice,transform:'translate(0 27) scale(.18)'},
  {d:voice,transform:'translate(92.16 119.16) scale(.18) rotate(180)'},
  {d:'M10 109L34 34Q38 22 49 22Q60 22 64 34L89 109H69L62 88H35L29 109ZM43 48L39 72H58L51 48Q47 41 43 48Z',transform:'translate(100 0)'},
  {d:'M102 22H121V82Q121 92 132 92H137V109H128Q102 109 102 84Z',transform:'translate(100 0)'},
  {d:'M179 51Q211 51 211 81Q211 112 179 112Q147 112 147 81Q147 51 179 51ZM179 68Q166 68 166 81Q166 95 179 95Q192 95 192 81Q192 68 179 68Z',transform:'translate(100 0)'},
  // Waw joins lam at the shared baseline; alif and its hamza remain separate.
  {d:'M248 63Q272 63 277 88H291V105H278Q274 134 242 134H227V117H241Q257 117 261 105H250Q228 105 228 85Q228 63 248 63ZM249 79Q241 79 241 86Q241 92 250 92H262Q260 79 249 79Z',transform:'translate(116 0)'},
  {d:'M291 22H310V82Q310 107 287 109H275V92H282Q291 92 291 80Z',transform:'translate(116 0)'},
  {d:'M330 52H349V109H330Z',transform:'translate(116 0)'},
  {d:'M326 40H354V29H342Q334 29 334 24Q334 20 340 20Q345 20 349 24L357 15Q350 8 340 8Q322 8 322 22Q322 29 328 32H326Z',transform:'translate(116 0)'},
];
