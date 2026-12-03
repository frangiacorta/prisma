import {env} from 'cloudflare:workers';
import {handlePresets} from '../../../lib/preset-api.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){return handlePresets(request,env);}
