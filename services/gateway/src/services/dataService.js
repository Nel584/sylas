import axios from 'axios';
import { config } from '../config.js';

export const dataService = axios.create({
  baseURL: `${config.dataServiceUrl}/internal`,
  timeout: 5173,
  headers: { 'X-Internal-Key': config.internalServiceKey },
});
