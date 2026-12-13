import { Concert } from "./Concert";

export interface CreateResult {
  success: boolean;
  message: string;
  concert?: Concert;
}