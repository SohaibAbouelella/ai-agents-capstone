#!/usr/bin/env node

import { Command } from 'commander';
import Parser from 'rss-parser';
import chalk from 'chalk';
import ora from 'ora';
import boxen from 'boxen';

// Helper to calculate relative time (e.g. "2 hours ago")
function timeAgo(dateString) {
  const now = new Date();
  const date = new Date(dateString);
  const seconds = Math.floor((now - date) / 1000);

  if (isNaN(seconds)) return dateString;
  if (seconds < 0) return 'Just now';

  const intervals = {
    year: 31536000,
    month: 2592000,
    week: 604800,
    day: 86400,
    hour: 3600,
    minute: 60
  };

  for (const [key, value] of Object.entries(intervals)) {
    const count = Math.floor(seconds / value);
    if (count >= 1) {
      return `${count} ${key}${count > 1 ? 's' : ''} ago`;
    }
  }
  return 'Just now';
}

const parser = new Parser();
const program = new Command();

program
  .name('stock-news')
  .description('CLI to fetch the latest stock market news from Google News')
  .version('1.0.0')
  .option('-q, --query <query>', 'Search query for the news', 'stock market')
  .option('-s, --stock <symbol>', 'Search news specifically for a stock symbol (e.g., AAPL, GOOG)')
  .option('-l, --limit <number>', 'Number of news articles to display', (val) => parseInt(val, 10), 10)
  .option('-d, --detailed', 'Show detailed article descriptions/snippets')
  .parse(process.argv);

const options = program.opts();

// If --stock is provided, construct a specific stock search query
let searchQuery = options.query;
if (options.stock) {
  searchQuery = `${options.stock.toUpperCase()} stock`;
}

// Construct Google News RSS Feed URL
const feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(searchQuery)}&hl=en-US&gl=US&ceid=US:en`;

// Create a stylish header using boxen
const headerText = 
  chalk.bold.cyanBright('GOOGLE NEWS CLI') + '\n' +
  chalk.gray('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━') + '\n' +
  chalk.white(`Query: `) + chalk.greenBright(searchQuery) + '\n' +
  chalk.white(`Limit: `) + chalk.yellowBright(options.limit) + ' articles';

const headerBox = boxen(headerText, {
  padding: 1,
  margin: { top: 1, bottom: 1 },
  borderStyle: 'round',
  borderColor: 'cyan',
  title: '📈 Stock Market News',
  titleAlignment: 'center'
});

console.log(headerBox);

const spinner = ora({
  text: 'Fetching latest news articles from Google News...',
  color: 'cyan'
}).start();

(async () => {
  try {
    const feed = await parser.parseURL(feedUrl);
    spinner.succeed(chalk.green('Successfully fetched news articles!\n'));

    const items = feed.items.slice(0, options.limit);

    if (items.length === 0) {
      console.log(chalk.yellow('No news articles found for this search.'));
      return;
    }

    items.forEach((item, index) => {
      // Google News RSS titles usually end with " - Source Name"
      // Let's parse it to separate the title and the source for cleaner display.
      let cleanTitle = item.title;
      let sourceName = 'Google News';
      
      const lastDashIndex = item.title.lastIndexOf(' - ');
      if (lastDashIndex !== -1) {
        cleanTitle = item.title.substring(0, lastDashIndex);
        sourceName = item.title.substring(lastDashIndex + 3);
      }

      const numberLabel = chalk.bold.cyanBright(`[${index + 1}]`);
      const titleLabel = chalk.bold.white(cleanTitle);
      const sourceLabel = chalk.bold.green(sourceName);
      const timeLabel = chalk.gray(`(${timeAgo(item.pubDate)})`);

      console.log(`${numberLabel} ${titleLabel}`);
      console.log(`    Source: ${sourceLabel}  ${timeLabel}`);

      if (options.detailed && item.contentSnippet) {
        // Clean up any extra whitespaces or newlines in snippet
        const cleanSnippet = item.contentSnippet.replace(/\s+/g, ' ').trim();
        console.log(`    ${chalk.italic.yellow(cleanSnippet)}`);
      }

      console.log(`    Link: ${chalk.underline.blue(item.link)}`);
      console.log(); // Blank line for spacing
    });

    console.log(chalk.gray(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`));
    console.log(chalk.cyan(`Thank you for using Google Stock Market News CLI!`));
    console.log(chalk.gray(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`));
  } catch (error) {
    spinner.fail(chalk.red('Failed to fetch stock market news.'));
    console.error(chalk.red('\nError Details:'), error.message);
    process.exit(1);
  }
})();
