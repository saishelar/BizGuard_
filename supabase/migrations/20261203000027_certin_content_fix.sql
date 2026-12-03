-- CERT-In library fix: the Guidelines list has 22 older guidelines (2003 to 2011), not 21.
update public.law_instrument
   set summary = 'The 22 technical guidelines CERT-In published between 2003 and 2011, still listed on its site. Many cover products and versions that are long out of support, so read them as background, not current practice.'
 where slug = 'certin-guidelines-2003-2011'
   and summary like 'The 21 technical guidelines%';
