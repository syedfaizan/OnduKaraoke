/**
 * Ondu Karaoke — local karaoke song buffer.
 *
 * 80 real, embeddable YouTube karaoke videos (English, Hindi, Kannada),
 * verified via YouTube's keyless oEmbed endpoint. The player only needs a
 * videoId + title + channel + thumbnail URL, so this catalogue works with
 * ZERO YouTube Data API calls — it keeps the party singing when the free
 * daily quota (or our local safety cap) is hit.
 *
 * Thumbnails are rendered from the fixed i.ytimg.com URL in
 * `shared/youtube.js` (`videoThumbnail`), so they are not stored here.
 *
 * To add your own: drop a { videoId, title, channel, language } line in.
 */

export const LOCAL_SONGS = [
  { videoId: "0clDXacCD9E", title: "Gulabi Aankhen - Karaoke with scrolling Lyric — Mohammed Rafi Karaoke — Hindi Sing Along", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "aZGSmUNuEQk", title: "Main Agar Kahoon - Om Shanti Om (Karaoke with Lyrics)", channel: "AlgoRhythm Studio", language: "hindi" },
  { videoId: "UKdBxmdeXZw", title: "O Mere Dil Ke Chain - Karaoke with scrolling Lyrics — Kishore Kumar Karaoke — Hindi Sing Along", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "Mqkmk29SqlA", title: "Tum Hi Ho Karaoke with Lyrics Full Song - Aashiqui 2 — Arijit Singh — SingTunes", channel: "Sing Tunes", language: "hindi" },
  { videoId: "gsTTKvzRMg4", title: "[ KaraOKE with Lyrics ] Ae Dil Hai Mushkil lyrics — Arijit Singh, Pritam", channel: "Karaoke Songs Hindi", language: "hindi" },
  { videoId: "7QbWTk3ah3w", title: "Aadat - Atif Aslam (Karaoke Version)", channel: "Mic&Music", language: "hindi" },
  { videoId: "KO7gx5p919Q", title: "YE RAATEIN YE MAUSAM - KARAOKE — Unplugged — Kishore Kumar — Asha Bhosle — Old Hit Songs", channel: "Om Swastik Music", language: "hindi" },
  { videoId: "17bJ89Ht7zs", title: "Pehla Nasha — Karaoke Song with Lyrics — Jo Jeeta Woh Sikandar — Udit Narayan — Amir Khan", channel: "Saregama Karaoke", language: "hindi" },
  { videoId: "HimhUheIJoA", title: "Moh Moh Ke Dhaage - Papon (Karaoke)", channel: "Nitin Tomar", language: "hindi" },
  { videoId: "h0eUW73q0DQ", title: "Last Christmas - Wham! (Karaoke Songs With Lyrics - Original Key)", channel: "Musisi Karaoke", language: "english" },
  { videoId: "D6wQgZBsfyM", title: "Tere Jaisa Yaar Kahan – Karaoke with Scrolling Lyrics — Yaarana — Kishore Kumar", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "vylpatB3hvo", title: "Jab Koi Baat Bigad Jaye - Karaoke with scrolling Lyrics — 90s Karaoke — Hindi Sing Along", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "yKX7k8dIIjw", title: "Ye Ratein Ye Mausam – Karaoke with Scrolling Lyrics — Dilli Ka Thug — Kishore Kumar & Asha Bhosale", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "k9OCGQl5HMI", title: "Risk It All - Bruno Mars (Karaoke Songs With Lyrics - Original Key)", channel: "Musisi Karaoke", language: "english" },
  { videoId: "M7Qg5H0luo0", title: "Easy On Me - Adele (Karaoke Songs With Lyrics - Original Key)", channel: "Musisi Karaoke", language: "english" },
  { videoId: "z1-_00-hTU4", title: "California King Bed - Rihanna (Karaoke Version)", channel: "SingmicPH", language: "english" },
  { videoId: "ftDkriUj4E0", title: "HOPELESSLY DEVOTED TO YOU - Olivia Newton-John [ KARAOKE VERSION ]", channel: "Karaoke Master PH", language: "english" },
  { videoId: "mZd_vB-6aYs", title: "Ye Sham Mastani - Karaoke with scrolling Lyrics — Kishore Kumar Karaoke — Hindi Sing Along", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "ou8UVYvOnU8", title: "Aanewala Pal KARAOKE — Kishore Kumar — Golmaal (1979) — Hindi & English Lyrics — RD Burman", channel: "Star Singer Karaoke", language: "hindi" },
  { videoId: "FkIBpZznuCc", title: "Kya Hua Tera Vada KARAOKE — Mohd. Rafi — Hum Kisi Se Kum Naheen — Hindi & Eng Lyrics", channel: "Star Singer Karaoke", language: "hindi" },
  { videoId: "wh_dV4GkE8k", title: "Dilbar mere kab tak mujhe — clean karaoke with scrolling lyrics", channel: "Satish Lalwani karaoke", language: "hindi" },
  { videoId: "MYmIM_p3gsc", title: "MAIN KOI AISA GEET GAOON — KARAOKE WITH SCROLLING LYRICS — YES BOSS 1997 — SHAHRUKH KHAN — ABHIJEET", channel: "Xenuin", language: "hindi" },
  { videoId: "DyyiiiFmwjg", title: "Chura Liyaa — KARAOKE Eng & Hindi Lyrics — Asha & Mohd. Rafi — Yaadon Ki Baaraat (1973) — RD Burman", channel: "Star Singer Karaoke", language: "hindi" },
  { videoId: "fbqsjLcG98k", title: "Do Dil Mil Rahe Hain – Karaoke with Scrolling Lyrics — Pardes — Kumar Sanu", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "6gazAztgLIQ", title: "Phoolon Ke Rang Se - Karaoke with scrolling Lyric — Kishore Kumar Karaoke — Hindi Sing Along", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "ev_Gi342jjU", title: "O Meghave Meghave HD Clear Karaoke with Lyrics — Shrungara Kavya — Hamsalekha Music", channel: "C Kannada Music", language: "kannada" },
  { videoId: "2sqCKVu5NuM", title: "Ee Sanje Yakagide Karaoke With Lyrics Kannada — Geleya - Sonu Nigam — Tarun Chandra — Kirat Bhattal", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "TAc8rEpstEI", title: "Ninade Nenapu Nanna Manadalli kannada karaoke song", channel: "Chandrashekhar Desai Kannada Karaoke Songs", language: "kannada" },
  { videoId: "hXqtzzlZmZ4", title: "NAGUVA NAYANA AMA KARAOKE", channel: "Anu Music Academy", language: "kannada" },
  { videoId: "fg_Xt6amX18", title: "Geethanjali Haalugennege Karaoke / CBI Shankar Kannada movie", channel: "Gaanayana Lahari", language: "kannada" },
  { videoId: "zotxpmkVNXg", title: "Anisuthide Karaoke With Lyrics Kannada English — Mungaru Male — Sonu Nigam — Ganesh — Pooja Gandhi", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "yvdDYgWjG0M", title: "Usire Usire Karaoke With Lyrics Kannada — Rajesh Krishnan — Huchcha — Kiccha Sudeep", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "TnmXJmOVbOE", title: "Neenendare nannolage karaoke with lyrics", channel: "Singers Zone Karaoke Gallery", language: "kannada" },
  { videoId: "AtxXhMIj8nE", title: "Ninnindale ninnindale karaoke with lyrics", channel: "Singers Zone Karaoke Gallery", language: "kannada" },
  { videoId: "hAwE8ZBipT0", title: "Lokave Helida Maatidu Karaoke With Lyrics Kannada — Premaloka — Kannada Songs — Ravichandran — Juhi", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "ZSZwwpScvhg", title: "Baanigondu Elle Ellide Karaoke With Lyrics Kannada — Premada Kanike — Rajkumar Songs", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "EbFgEEqDGVk", title: "Paravashanadenu Karaoke From Paramthma Movie ( Kannada )", channel: "Sunil Ramachari Studio", language: "kannada" },
  { videoId: "J8T9Mzz98xI", title: "Nee Naade Naa Kannada Karaoke with Lyrics — Murali Meets Meera #sakaraokes", channel: "S A KARAOKES", language: "kannada" },
  { videoId: "ObtgTcKHbSM", title: "Nammura Yuvarani karaoke with lyrics", channel: "Mahantesh Araballi", language: "kannada" },
  { videoId: "iDFhcEfviB8", title: "Neera Bittu Nelada Mele Karaoke With Lyrics Kannada English — Kannada Songs", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "2P2FFG8b7P8", title: "Kenakuthide Ninna Kannota - Karaoke — Aasegobba Meesegobba — ShivaRajkumar, Sudha Rani", channel: "MRT Music", language: "kannada" },
  { videoId: "8bKn4lxRIRI", title: "Bareyada mounada kavithe kannada karaoke with female voice (ಬರೆಯದ ಮೌನದ ಕವಿತೆ ಕನ್ನಡ ಕರೋಕೆ)", channel: "MallikKalkuni karaoke", language: "kannada" },
  { videoId: "YRDK_O7kgbg", title: "Nooru Janmaku Karaoke With Lyrics Kannada — America America — Ramesh Aravind — Hema Panchamukhi", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "UAP-thiK8ZE", title: "Jotheyali Jothe Jotheyali (HD) Karaoke Kannada English Lyrics — #GeethaSongs #KannadaKaraoke", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "OAbokF1nd8s", title: "DANCING QUEEN - ABBA (Karaoke Version)", channel: "Viaverse", language: "english" },
  { videoId: "DzeMC66DDmU", title: "Chalte Chalte Mere Ye Geet – Karaoke with Scrolling Lyrics — Chalte Chalte — Kishore Kumar", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "1--pwdu-eJE", title: "Die With A Smile - Lady Gaga, Bruno Mars (Karaoke Songs With Lyrics - Original Key)", channel: "Musisi Karaoke", language: "english" },
  { videoId: "kSnt3fQJ4yQ", title: "Iris - Goo Goo Dolls (Karaoke Version With Lyrics)", channel: "SingIt PH", language: "english" },
  { videoId: "4uaYKf5Yd_k", title: "UNTIL I FOUND YOU - Stephen Sanchez & Em Beihold (Karaoke Version)", channel: "Global KaraokeyTV", language: "english" },
  { videoId: "yBvVk2UOO4c", title: "Harleys in Hawaii - Katy Perry (Karaoke Songs With Lyrics - Original Key)", channel: "Musisi Karaoke", language: "english" },
  { videoId: "6csSns-GW0I", title: "Tame Impala & JENNIE - Dracula (Remix) Karaoke Instrumental Lower Higher Male Female & Original Key", channel: "Karaoke All Keys", language: "english" },
  { videoId: "FrN_2Mj-u8Q", title: "Treat You Better - Shawn Mendes Karaoke (With Guide Melody) Instrumental", channel: "EdKara", language: "english" },
  { videoId: "r9Buw-Qasdo", title: "PERFECT - Ed Sheeran (HQ KARAOKE VERSION with lyrics)", channel: "Agaw Music Karaoke", language: "english" },
  { videoId: "ZJaol5jGJx8", title: "Pretty Little Baby - Connie Francis (Karaoke Version)", channel: "KaraokeyTV", language: "english" },
  { videoId: "4nbqDYdGPZY", title: "The One That Got Away - Katy Perry (Karaoke Version)", channel: "KaraokeyTV", language: "english" },
  { videoId: "gk_2jzq6LfY", title: "YEH SHAAM MASTAANI - KARAOKE TRACK — Kishore Kumar — Rajesh Khanna — R.D. Burman — Unplugged.", channel: "Om Swastik Music", language: "hindi" },
  { videoId: "g6C-GUy6a3s", title: "KYA HUA TERA WAADA KARAOKE HINDI", channel: "GEET SANGEET", language: "hindi" },
  { videoId: "VZSd0isLseE", title: "Nothing's Gonna Change My Love For You - George Benson (Karaoke)", channel: "GoldenKeys Karaoke", language: "english" },
  { videoId: "Va_XZQeHRys", title: "Wonderful Tonight / Karaoke Version / Eric Clapton", channel: "Nice Karaoke", language: "english" },
  { videoId: "-dYPnxbS-gw", title: "Dil Kya Kare – Karaoke with scrolling Lyrics — Julie — Kishore Kumar", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "yGu64klLhn0", title: "Gehra Hua Karaoke With Scrolling Lyrics — Dhurandhar — Shashwat Sachdev, Arijit Singh, Irshad Kamil", channel: "Nitin Tomar", language: "hindi" },
  { videoId: "b121IDiBBDA", title: "Monta Re - Lootera (Karaoke with Lyrics)", channel: "roshanjosekaraoke", language: "hindi" },
  { videoId: "fUZ-z_EO2sE", title: "Labon Ko - Karaoke With Scrolling Lyrics - Bhool Bhulaiyaa - Singer K.K", channel: "Tarun Thakkar", language: "hindi" },
  { videoId: "_JNl1F_zUDY", title: "My Heart Is Beating - Julie (Karaoke with Lyrics)", channel: "UMM FOR KARAOKE MUSIC TRAVEL", language: "hindi" },
  { videoId: "lliOMRkFosQ", title: "Mere Sapno Ki Rani Karaoke with Scrolling Lyrics-Hindi & English", channel: "Sudhanshu Karaoke", language: "hindi" },
  { videoId: "sVYQJ_k3dNs", title: "Pahla Nasha Pahla Khumaar Karaoke with Scrolling Lyrics", channel: "Karaoke Santanu & Malabika Old", language: "hindi" },
  { videoId: "DVt_sCtCdPk", title: "Saiyaara Title Song — Saiyaara — Karaoke with Lyrics Eng & हिंदी — Sebin Xavier — Ahaan Pandey", channel: "Nitin Tomar", language: "hindi" },
  { videoId: "RHTgl2d-0i4", title: "Aap Ki Nazron Ne Samjha - Karaoke with scrolling Lyrics — Anpadh — Lata Mangeshkar", channel: "RangTarang Studio", language: "hindi" },
  { videoId: "WTrylXeWsfw", title: "Nee Amruthadhare — Karaoke — Amruthadhare — Dhyaan — Ramya", channel: "Anand Audio Karaoke", language: "kannada" },
  { videoId: "egn7xdlR7Gw", title: "Yaava Kaviyu Bareyalaara Karaoke — Bhagyada Lakshmi Baramma — Dr. Rajkumar, Madhavi — Kannada Song", channel: "MRT Music", language: "kannada" },
  { videoId: "dpzSWQn966o", title: "Jenina Holeyo Karaoke — Chalisuva Modagalu — Dr. Rajkumar, Ambika, Saritha — Rajan - Nagendra", channel: "MRT Music", language: "kannada" },
  { videoId: "I0TpnY6DTyM", title: "Aseya bhava olavina jeeva Kannada karaoke song with lyrics", channel: "Veeresh devaramani*", language: "kannada" },
  { videoId: "OJGf2RoNd28", title: "Minchagi Neenu Karaoke With Lyrics Kannada English — Gaalipata — Sonu Nigam — Ganesh — Kannada Dual", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "oEibM6Lom3A", title: "E sundara beladingala karaoke with lyrics", channel: "Singers Zone Karaoke Gallery", language: "kannada" },
  { videoId: "ANy2-a8RxN8", title: "Aakaash Deepavu Neenu Karaoke Chandrashekhar Desai", channel: "Chandrashekhar Desai Kannada Karaoke Songs", language: "kannada" },
  { videoId: "1znx6MvBJ_8", title: "Bombe Heluthaite Karaoke With Lyrics Kannada English — RAAJAKUMARA — Dual Language Lyrics", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "lA4opCRT78w", title: "Yaare Neenu Roja Hoove Karaoke With Lyrics Kannada — Naanu Nanna Hendthi - Ravichandran - S.P. B", channel: "Om Namah Shivay", language: "kannada" },
  { videoId: "KdT42Ibl7g4", title: "Yendo kanda kanasu adu nanna manasu karaoke with sinking lyrics", channel: "Singers Zone Karaoke Gallery", language: "kannada" },
  { videoId: "WL8mt7z6S80", title: "BHALE BHALE CHANDADA", channel: "Duruvaraj karaoke Duruvaraj karaoke", language: "kannada" },
  { videoId: "a3vO3thiYV4", title: "ABBA - Dancing Queen (Karaoke Version) with Lyrics On Screen", channel: "Zoom Karaoke Official", language: "english" },
];

/** Maximum number of local matches returned for one search. */
export const LOCAL_RESULTS_LIMIT = 40;

/** Add the standard static thumbnail to a local catalogue entry. */
export function toLocalSong(entry) {
  return {
    videoId: entry.videoId,
    title: entry.title,
    channel: entry.channel,
    thumbnail: `https://i.ytimg.com/vi/${entry.videoId}/hqdefault.jpg`,
  };
}

/**
 * Rank local karaoke songs against a query (title, channel and language).
 * Every word must appear somewhere in the entry; phrase matches rank higher.
 * An empty query returns the first `limit` songs so guests can just browse.
 */
export function findLocalSongs(rawQuery, limit = LOCAL_RESULTS_LIMIT) {
  const query = String(rawQuery || '').toLowerCase().trim();
  if (!query) return LOCAL_SONGS.slice(0, limit).map(toLocalSong);

  const words = query.split(/\s+/).filter(Boolean);
  const scored = [];

  for (const entry of LOCAL_SONGS) {
    const haystack = `${entry.title} ${entry.channel} ${entry.language}`.toLowerCase();
    if (!words.every((word) => haystack.includes(word))) continue;
    const title = entry.title.toLowerCase();
    let score = title.includes(query) ? 10 : 0;
    for (const word of words) {
      if (title.startsWith(word)) score += 4;
      else if (title.includes(word)) score += 2;
      else score += 1;
    }
    scored.push({ entry, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(({ entry }) => toLocalSong(entry));
}

/** Pick a random local karaoke song, optionally from one language. */
export function randomLocalSong(languageKey) {
  const pool = languageKey
    ? LOCAL_SONGS.filter((entry) => entry.language === String(languageKey).toLowerCase())
    : LOCAL_SONGS;
  const list = pool.length ? pool : LOCAL_SONGS;
  return toLocalSong(list[Math.floor(Math.random() * list.length)]);
}
