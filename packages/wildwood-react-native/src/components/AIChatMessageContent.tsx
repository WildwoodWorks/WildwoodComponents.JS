import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, TextStyle } from 'react-native';
import { parseChatMarkdown } from '@wildwood/core';
import type { ChatTableBlock } from '@wildwood/core';

const MIN_COLUMN_WIDTH = 72;
const MAX_COLUMN_WIDTH = 220;
const CHARACTER_WIDTH = 8;
const CELL_PADDING = 10;

/** Every row is laid out on its own, so the columns only line up when their widths are fixed. */
function columnWidths({ header, rows }: ChatTableBlock): number[] {
  return header.map((title, column) => {
    const longest = rows.reduce((length, row) => Math.max(length, row[column].length), title.length);
    return Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, longest * CHARACTER_WIDTH + CELL_PADDING * 2));
  });
}

function ChatTable({ table, textStyle }: { table: ChatTableBlock; textStyle: StyleProp<TextStyle> }) {
  const widths = columnWidths(table);
  const renderRow = (cells: string[], key: string, rowStyle?: object, cellTextStyle?: TextStyle) => (
    <View key={key} style={[styles.row, rowStyle]}>
      {cells.map((cell, column) => (
        <View key={column} style={[styles.cell, { width: widths[column] }]}>
          <Text style={[textStyle, styles.cellText, { textAlign: table.alignments[column] ?? 'left' }, cellTextStyle]}>
            {cell}
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <ScrollView horizontal style={styles.tableScroll}>
      <View style={styles.table}>
        {renderRow(table.header, 'header', styles.headerRow, styles.headerText)}
        {table.rows.map((cells, index) => renderRow(cells, String(index), index % 2 ? styles.stripedRow : undefined))}
      </View>
    </ScrollView>
  );
}

/**
 * An assistant message. Pipe tables become a grid that scrolls sideways; everything else is the
 * plain text it always was. The table rules are core's `parseChatMarkdown`.
 */
export function AIChatMessageContent({ content, textStyle }: { content: string; textStyle: StyleProp<TextStyle> }) {
  const blocks = parseChatMarkdown(content);
  if (!blocks.some((block) => block.type === 'table')) {
    return <Text style={textStyle}>{content}</Text>;
  }
  return (
    <View style={styles.blocks}>
      {blocks.map((block, index) =>
        block.type === 'table' ? (
          <ChatTable key={index} table={block} textStyle={textStyle} />
        ) : (
          <Text key={index} style={textStyle}>
            {block.text}
          </Text>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  blocks: {
    flexShrink: 1,
  },
  tableScroll: {
    marginVertical: 8,
  },
  table: {
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: '#D1D5DB',
  },
  row: {
    flexDirection: 'row',
  },
  headerRow: {
    backgroundColor: '#E5E7EB',
  },
  stripedRow: {
    backgroundColor: '#FFFFFF',
  },
  cell: {
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#D1D5DB',
    paddingVertical: 6,
    paddingHorizontal: CELL_PADDING,
  },
  cellText: {
    fontSize: 14,
  },
  headerText: {
    fontWeight: '600',
  },
});
