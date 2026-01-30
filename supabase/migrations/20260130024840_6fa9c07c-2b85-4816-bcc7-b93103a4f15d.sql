-- Corrigir função normalize_slug com search_path
CREATE OR REPLACE FUNCTION public.normalize_slug(input_text text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  result text;
BEGIN
  result := lower(input_text);
  result := translate(result, 
    'àáâãäåèéêëìíîïòóôõöùúûüýÿñç',
    'aaaaaaeeeeiiiiooooouuuuyync');
  result := regexp_replace(result, '[^a-z0-9]+', '-', 'g');
  result := trim(both '-' from result);
  result := regexp_replace(result, '-+', '-', 'g');
  RETURN result;
END;
$$;