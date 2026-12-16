# Zeekr-oppfølging

Oversikt over tickets, PREclaims og claims sendt til Zeekr. Felles for Emirhan, Magnus, Serhat og Sebastian.
Siden ligger på GitHub Pages, sakene lagres i Supabase og er beskyttet av ett hovedpassord.

## Oppsett (én gang, ca. 15 minutter)

### 1. Supabase
1. Opprett gratis konto på supabase.com og lag et nytt prosjekt. Velg region **Europe** (f.eks. Stockholm eller Frankfurt).
2. **SQL Editor → New query**: lim inn hele `supabase-oppsett.sql` og trykk **Run**.
3. **Authentication → Sign In / Providers → Email**: slå **av** «Allow new users to sign up» (ellers kan hvem som helst lage seg en bruker).
4. **Authentication → Users → Add user → Create new user**:
   - E-post: `team@zeekr-oversikt.no`
   - Passord: hovedpassordet dere skal bruke (minst 12 tegn)
   - Huk av **Auto Confirm User**
5. **Project Settings → API** (eller knappen «Connect»): kopier **Project URL** og **anon public**-nøkkelen.

### 2. config.js
Lim inn de to verdiene i `config.js` og last opp endringen til GitHub.

### 3. GitHub Pages
Repoet → **Settings → Pages** → Source: **Deploy from a branch** → Branch: `main`, mappe `/ (root)` → **Save**.
Etter et par minutter ligger siden på `https://sebvcso.github.io/Zeekr-oversikt/`.

## Bruk
- Åpne lenken, velg hvem du er, skriv hovedpassordet. Du forblir innlogget i nettleseren til du trykker «Logg ut».
- Bytte passord: Supabase → Authentication → Users → team-brukeren → Reset/Update password. Alle må da logge inn på nytt.

## Godt å vite
- Koden i dette repoet er offentlig, men sakene er det ikke – de ligger i Supabase og krever passordet.
- Ikke skriv kundenavn i beskrivelse eller notater; regnr/VIN holder.
- Gratisprosjekter i Supabase settes på pause etter 7 dager uten bruk. Brukes siden jevnlig, skjer ikke det.
