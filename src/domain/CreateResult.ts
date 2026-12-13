import { Concert } from "./Concert";

export interface CreateResult {
  ok: boolean;
  reason: string;
  concert?: Concert;
}