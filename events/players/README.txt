Player and team-captain photos for event pages
==============================================
Every player in the fixtures gets a round avatar: a photo if you've added one,
otherwise their initials in a coloured circle. Their flag sits on the avatar
as a small badge.

HOW TO ADD A PHOTO
1. Put the image in this folder, e.g.  events/players/littler.webp
2. In the event's results file (events/data/<event>.txt), add the file name
   to the player's line in the [players] section:
       Littler | gb-eng | littler.webp
   For team events, add the captain's name too, and the photo is shown as
   the team's face card:
       Scotland | gb-sct | scotland-captain.webp | Sione Tuipulotu
3. Push both files. The page picks up the photo on its next load.

IMAGE TIPS
- Square, at least 96 x 96 px (displayed at 34 px, so 96 px stays sharp).
- WebP or JPG, under 30 KB each.
- Face centred, as the image is cropped to a circle.

IMAGE RIGHTS (important)
Player photos are almost always copyrighted by photo agencies or the sport's
governing body. Only use images you have the rights to publish, for example:
- photos from an official media or press kit, used within its terms
- images you've licensed from a photo agency
- photos released under a licence that allows reuse (for example Creative
  Commons on Wikimedia Commons), with the credit the licence requires
If you're not sure, leave the photo out: the initials avatar still looks good.
