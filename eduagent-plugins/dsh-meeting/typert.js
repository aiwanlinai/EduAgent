import {z} from 'zod';
import {contract} from './contract.js';
const api=contract(z);
export const TYPERT={package:api.package,face:'host',schemas:[],invocations:api.descriptors,model:{services:[],events:[],objects:[]}};
export default TYPERT;
