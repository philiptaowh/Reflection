export interface Cognition {
  id: string;
  title: string;
  content: string;
  source_text: string;
  status: 'active' | 'abandoned';
  abandoned_reason: string | null;
  restored_reason: string | null;
  created_at: string;
  updated_at: string;
  abandoned_at: string | null;
  restored_at: string | null;
}

export interface ReflectionLog {
  id: string;
  cognition_id: string;
  situation: string;
  analysis: string;
  result: string;
  experience: string | null;
  created_at: string;
  updated_at: string;
}
